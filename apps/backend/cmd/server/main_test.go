package main

import (
	"context"
	"io"
	"log/slog"
	"net"
	"net/http"
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"quran-project/apps/backend/internal/storage/minio"
	"quran-project/apps/backend/internal/transcribe"
)

func setObjectStoreEnv(t *testing.T) {
	t.Helper()
	t.Setenv("OBJECT_STORE_ENDPOINT", "store.example:9000")
	t.Setenv("OBJECT_STORE_ACCESS_KEY", "access")
	t.Setenv("OBJECT_STORE_SECRET_KEY", "secret")
	t.Setenv("OBJECT_STORE_BUCKET", "uploads")
	t.Setenv("OBJECT_STORE_USE_SSL", "true")
	t.Setenv("OBJECT_STORE_REGION", "auto")
}

func TestObjectStoreConfigReadsEnv(t *testing.T) {
	setObjectStoreEnv(t)

	cfg, err := objectStoreConfig()
	require.NoError(t, err)
	require.Equal(t, minio.Config{
		Endpoint:  "store.example:9000",
		AccessKey: "access",
		SecretKey: "secret",
		UseSSL:    true,
		Bucket:    "uploads",
		Region:    "auto",
	}, cfg)
}

func TestObjectStoreConfigNamesMissingEnv(t *testing.T) {
	setObjectStoreEnv(t)
	t.Setenv("OBJECT_STORE_ACCESS_KEY", "")
	t.Setenv("OBJECT_STORE_BUCKET", "")

	_, err := objectStoreConfig()
	require.EqualError(t, err, "missing required env: OBJECT_STORE_ACCESS_KEY, OBJECT_STORE_BUCKET")
}

func TestEnvBool(t *testing.T) {
	require.False(t, envBool("ENVBOOL_UNSET", false))
	require.True(t, envBool("ENVBOOL_UNSET", true))

	t.Setenv("ENVBOOL", "true")
	require.True(t, envBool("ENVBOOL", false))

	t.Setenv("ENVBOOL", "false")
	require.False(t, envBool("ENVBOOL", true))

	t.Setenv("ENVBOOL", "1")
	require.True(t, envBool("ENVBOOL", false))

	t.Setenv("ENVBOOL", "notabool")
	require.True(t, envBool("ENVBOOL", true))
	require.False(t, envBool("ENVBOOL", false))
}

// Without CHIRP_PROJECT the backend still boots — scoring errors at request
// time, not startup.
func TestNewTranscriberUnavailableWhenChirpUnset(t *testing.T) {
	t.Setenv("CHIRP_PROJECT", "")

	tr, err := newTranscriber(context.Background(), slog.Default())
	require.NoError(t, err)
	require.NotNil(t, tr)

	_, scoreErr := tr.Transcribe(context.Background(), transcribe.Request{})
	require.ErrorIs(t, scoreErr, transcribe.ErrUnavailable)
}

// blockingServer starts serve with a handler that blocks until release is
// closed. started is closed once a request reaches the handler.
func blockingServer(t *testing.T, timeout time.Duration) (srv *http.Server, addr string, started, release chan struct{}, cancel context.CancelFunc, served chan error) {
	t.Helper()
	started = make(chan struct{})
	release = make(chan struct{})
	srv = &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		close(started)
		<-release
		_, _ = w.Write([]byte("done"))
	})}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	require.NoError(t, err)

	ctx, cancel := context.WithCancel(context.Background())
	served = make(chan error, 1)
	go func() { served <- serve(ctx, srv, ln, timeout) }()
	return srv, ln.Addr().String(), started, release, cancel, served
}

func get(addr string) <-chan string {
	body := make(chan string, 1)
	go func() {
		resp, err := http.Get("http://" + addr)
		if err != nil {
			body <- "error: " + err.Error()
			return
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(resp.Body)
		body <- string(b)
	}()
	return body
}

func TestServeFinishesInFlightRequestBeforeReturning(t *testing.T) {
	srv, addr, started, release, cancel, served := blockingServer(t, time.Minute)
	shuttingDown := make(chan struct{})
	srv.RegisterOnShutdown(func() { close(shuttingDown) })

	body := get(addr)
	<-started
	cancel()
	<-shuttingDown
	close(release)

	require.Equal(t, "done", <-body)
	require.NoError(t, <-served)
}

func TestServeReturnsErrorWhenDrainTimesOut(t *testing.T) {
	srv, addr, started, release, cancel, served := blockingServer(t, time.Millisecond)
	t.Cleanup(func() {
		close(release)
		_ = srv.Close()
	})

	_ = get(addr)
	<-started
	cancel()

	require.ErrorIs(t, <-served, context.DeadlineExceeded)
}
