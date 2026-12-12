export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // In dev without OTEL_EXPORTER_OTLP_ENDPOINT the SDK is not loaded.
    // NODE_ENV is constant-folded, so dev builds drop the
    // @opentelemetry/sdk-node tree.
    if (process.env.NODE_ENV !== 'production' && !process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
      return;
    }
    const { initTelemetry } = await import('./app/telemetry/sdk');
    await initTelemetry();
    console.log('OpenTelemetry initialized for quran-web');
  }
}
