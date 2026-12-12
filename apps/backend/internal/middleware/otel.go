package middleware

import (
	"bufio"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"sync"
	"time"

	"quran-project/apps/backend/internal/telemetry"

	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/metric"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/trace"
)

var (
	tracer trace.Tracer
	meter  metric.Meter

	httpServerDuration metric.Float64Histogram
	httpServerRequests metric.Int64Counter

	initOnce sync.Once
)

// Init is safe to call more than once; only the first call has effect.
func Init() error {
	var initErr error
	initOnce.Do(func() {
		tracer = telemetry.Tracer()
		meter = telemetry.Meter()

		var err error
		httpServerDuration, err = meter.Float64Histogram(
			"http.server.duration",
			metric.WithDescription("HTTP server request duration in milliseconds"),
			metric.WithUnit("ms"),
		)
		if err != nil {
			initErr = fmt.Errorf("middleware: register http.server.duration: %w", err)
			return
		}

		httpServerRequests, err = meter.Int64Counter(
			"http.server.requests.total",
			metric.WithDescription("Total HTTP server requests"),
		)
		if err != nil {
			initErr = fmt.Errorf("middleware: register http.server.requests.total: %w", err)
			return
		}
	})
	return initErr
}

func OTEL(next http.Handler) http.Handler {
	_ = Init()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		ctx := otel.GetTextMapPropagator().Extract(r.Context(), propagation.HeaderCarrier(r.Header))

		spanName := r.Method + " " + r.URL.Path
		ctx, span := tracer.Start(ctx, spanName,
			trace.WithSpanKind(trace.SpanKindServer),
			trace.WithAttributes(
				attribute.String("http.method", r.Method),
				attribute.String("http.url", r.URL.String()),
				attribute.String("http.scheme", r.URL.Scheme),
				attribute.String("http.target", r.URL.Path),
				attribute.String("http.host", r.Host),
				attribute.String("http.user_agent", r.UserAgent()),
			),
		)
		defer span.End()

		rw := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}

		next.ServeHTTP(rw, r.WithContext(ctx))

		duration := time.Since(start).Milliseconds()
		statusCode := rw.statusCode

		span.SetAttributes(
			attribute.Int("http.status_code", statusCode),
			attribute.Int64("http.response_content_length", rw.written),
		)

		if statusCode >= 500 {
			span.SetAttributes(attribute.Bool("error", true))
		}

		attrs := metric.WithAttributes(
			attribute.String("http.method", r.Method),
			attribute.String("http.route", r.URL.Path),
			attribute.Int("http.status_code", statusCode),
		)

		httpServerDuration.Record(ctx, float64(duration), attrs)
		httpServerRequests.Add(ctx, 1, attrs)

		logger := telemetry.Logger()
		logger.InfoContext(ctx, "HTTP request",
			slog.String("method", r.Method),
			slog.String("path", r.URL.Path),
			slog.Int("status", statusCode),
			slog.Int64("duration_ms", duration),
			slog.String("user_agent", r.UserAgent()),
		)
	})
}

type responseWriter struct {
	http.ResponseWriter
	statusCode int
	written    int64
}

func (rw *responseWriter) WriteHeader(statusCode int) {
	rw.statusCode = statusCode
	rw.ResponseWriter.WriteHeader(statusCode)
}

func (rw *responseWriter) Write(b []byte) (int, error) {
	n, err := rw.ResponseWriter.Write(b)
	rw.written += int64(n)
	return n, err
}

func (rw *responseWriter) Flush() {
	if f, ok := rw.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func (rw *responseWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	if h, ok := rw.ResponseWriter.(http.Hijacker); ok {
		return h.Hijack()
	}
	return nil, nil, http.ErrNotSupported
}
