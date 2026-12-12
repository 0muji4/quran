FROM golang:1.27 AS builder

WORKDIR /app

COPY go.work go.work.sum ./
COPY apps/backend ./apps/backend
COPY packages ./packages
# go.work lists the `quran-project/db` module, so db/go.mod must be present.
COPY db ./db

ENV CGO_ENABLED=0

RUN cd apps/backend \
    && go build -ldflags="-s -w" -o /bin/backend ./cmd/server \
    && go build -ldflags="-s -w" -o /bin/healthcheck ./cmd/healthcheck

FROM gcr.io/distroless/static:nonroot

WORKDIR /app

COPY --from=builder /bin/backend /bin/backend
COPY --from=builder /bin/healthcheck /bin/healthcheck

USER nonroot:nonroot

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/bin/healthcheck"]

ENTRYPOINT ["/bin/backend"]
