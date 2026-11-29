package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"quran-project/apps/backend/internal/handler"
	"quran-project/apps/backend/internal/middleware"
	"quran-project/apps/backend/internal/repo/postgres"
	"quran-project/apps/backend/internal/scoring"
	"quran-project/apps/backend/internal/service"
	"quran-project/apps/backend/internal/storage/minio"
	"quran-project/apps/backend/internal/telemetry"
	"quran-project/apps/backend/internal/transcribe"
	"quran-project/apps/backend/internal/transcribe/chirp"
	"quran-project/apps/backend/internal/transcribe/unavailable"
	"quran-project/packages/go-pkg/db"

	_ "github.com/jackc/pgx/v5/stdlib"
)

const (
	readHeaderTimeout = 10 * time.Second
	idleTimeout       = 2 * time.Minute
	// shutdownTimeout bounds the drain after SIGTERM. Cloud Run sends SIGKILL
	// 10 seconds after SIGTERM, so a longer drain would never finish.
	shutdownTimeout = 10 * time.Second
)

func main() {
	ctx := context.Background()

	if err := telemetry.Init(ctx); err != nil {
		log.Printf("telemetry init failed: %v", err)
	}
	telemetry.InitLogger()
	if err := telemetry.InitMetrics(); err != nil {
		log.Printf("metrics init failed: %v", err)
	}
	if err := middleware.Init(); err != nil {
		log.Printf("middleware init failed: %v", err)
	}

	logger := telemetry.Logger()
	logger.Info("Starting quran-backend service")

	authToken := os.Getenv("BACKEND_AUTH_TOKEN")
	if authToken == "" {
		log.Fatal("BACKEND_AUTH_TOKEN is required")
	}

	dbConn, err := db.Connect(ctx, db.Config{
		DSN:        os.Getenv("DATABASE_URL"),
		DriverName: "pgx",
	})
	if err != nil {
		log.Fatalf("db connect failed: %v", err)
	}

	repository := postgres.NewRepository(dbConn)
	svc := service.SurahService{
		SurahRepo: repository,
		AyahRepo:  repository,
	}

	store, err := newObjectStore(ctx, logger)
	if err != nil {
		log.Fatalf("object storage init failed: %v", err)
	}

	transcriber, err := newTranscriber(ctx, logger)
	if err != nil {
		log.Fatalf("transcriber init failed: %v", err)
	}

	engine, err := scoring.NewEngine(store, transcriber)
	if err != nil {
		log.Fatalf("scoring engine init failed: %v", err)
	}

	jobs := scoring.NewJobService(svc, repository, engine)

	mux := http.NewServeMux()
	rest := handler.REST{SurahService: svc, Jobs: jobs}
	rest.Register(mux)
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	protocols := new(http.Protocols)
	protocols.SetHTTP1(true)
	protocols.SetUnencryptedHTTP2(true)

	server := &http.Server{
		Addr:              ":" + port,
		Handler:           middleware.RequireBearerToken(authToken, handler.Multiplex(handler.NewGRPCServer(svc, jobs), middleware.OTEL(mux))),
		Protocols:         protocols,
		ReadHeaderTimeout: readHeaderTimeout,
		IdleTimeout:       idleTimeout,
	}

	ln, err := net.Listen("tcp", server.Addr)
	if err != nil {
		log.Fatalf("listen failed: %v", err)
	}

	sigCtx, stop := signal.NotifyContext(ctx, os.Interrupt, syscall.SIGTERM)
	defer stop()

	logger.Info("backend listening", "addr", server.Addr)
	if err := serve(sigCtx, server, ln, shutdownTimeout); err != nil {
		log.Fatal(err)
	}
	logger.Info("backend stopped")
}

// serve runs srv on ln until ctx is done. It then stops accepting connections
// and waits up to timeout for in-flight requests to finish.
func serve(ctx context.Context, srv *http.Server, ln net.Listener, timeout time.Duration) error {
	served := make(chan error, 1)
	go func() { served <- srv.Serve(ln) }()

	select {
	case err := <-served:
		return err
	case <-ctx.Done():
	}

	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), timeout)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("shutdown: %w", err)
	}
	if err := <-served; !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// objectStoreConfig reads the object store settings from env. The endpoint,
// credentials and bucket are required, so a missing one stops startup instead
// of pointing the backend at a store it cannot read.
func objectStoreConfig() (minio.Config, error) {
	required := map[string]string{}
	var missing []string
	for _, key := range []string{
		"OBJECT_STORE_ENDPOINT",
		"OBJECT_STORE_ACCESS_KEY",
		"OBJECT_STORE_SECRET_KEY",
		"OBJECT_STORE_BUCKET",
	} {
		v := os.Getenv(key)
		if v == "" {
			missing = append(missing, key)
		}
		required[key] = v
	}
	if len(missing) > 0 {
		return minio.Config{}, fmt.Errorf("missing required env: %s", strings.Join(missing, ", "))
	}
	return minio.Config{
		Endpoint:  required["OBJECT_STORE_ENDPOINT"],
		AccessKey: required["OBJECT_STORE_ACCESS_KEY"],
		SecretKey: required["OBJECT_STORE_SECRET_KEY"],
		UseSSL:    envBool("OBJECT_STORE_USE_SSL", false),
		Bucket:    required["OBJECT_STORE_BUCKET"],
		Region:    os.Getenv("OBJECT_STORE_REGION"),
	}, nil
}

// newObjectStore builds the object store from env.
func newObjectStore(ctx context.Context, logger interface {
	Info(msg string, args ...any)
}) (*minio.Store, error) {
	cfg, err := objectStoreConfig()
	if err != nil {
		return nil, err
	}
	store, err := minio.NewStore(cfg)
	if err != nil {
		return nil, err
	}
	if envBool("OBJECT_STORE_ENSURE_BUCKET", false) {
		if err := store.EnsureBucket(ctx); err != nil {
			return nil, err
		}
		logger.Info("object storage bucket ensured", "bucket", cfg.Bucket)
	}
	return store, nil
}

// newTranscriber builds the Chirp transcriber, or the unavailable one when CHIRP_PROJECT is unset.
func newTranscriber(ctx context.Context, logger *slog.Logger) (transcribe.Transcriber, error) {
	cfg := chirp.Config{
		Project:      os.Getenv("CHIRP_PROJECT"),
		Location:     os.Getenv("CHIRP_LOCATION"),
		LanguageCode: os.Getenv("CHIRP_LANGUAGE_CODE"),
		Model:        os.Getenv("CHIRP_MODEL"),
	}
	if cfg.Project == "" {
		logger.Warn("CHIRP_PROJECT unset — scoring endpoints will return transcribe.ErrUnavailable until the env var is set")
		return unavailable.NewTranscriber(), nil
	}
	return chirp.NewTranscriber(ctx, cfg)
}

func envBool(key string, fallback bool) bool {
	raw := os.Getenv(key)
	if raw == "" {
		return fallback
	}
	v, err := strconv.ParseBool(raw)
	if err != nil {
		return fallback
	}
	return v
}
