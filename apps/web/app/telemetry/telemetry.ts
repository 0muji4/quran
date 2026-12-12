import { trace, metrics } from '@opentelemetry/api';

// Imports only @opentelemetry/api. The Node SDK is in ./sdk.ts, which only
// instrumentation.ts imports dynamically, so modules that import `tracer` do
// not bundle it.
const serviceName = process.env.OTEL_SERVICE_NAME || 'quran-web';

export const tracer = trace.getTracer(serviceName);
export const meter = metrics.getMeter(serviceName);
