'use client';

import {
  CompositePropagator,
  W3CBaggagePropagator,
  W3CTraceContextPropagator
} from '@opentelemetry/core';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { BatchSpanProcessor, StackContextManager, TracerProvider } from '@opentelemetry/sdk-trace';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';
import { context, propagation, trace, type Tracer } from '@opentelemetry/api';

// The browser cannot reach the internal collector, so it exports to
// NEXT_PUBLIC_OTEL_ENDPOINT; unset, the tracer is the no-op one. The flag stops
// StrictMode double mounts from registering two providers.

const BROWSER_SERVICE_NAME = 'quran-web-browser';

let initialised = false;

export const initWebTelemetry = (): void => {
  if (initialised) return;
  if (typeof window === 'undefined') return;

  const endpoint = process.env.NEXT_PUBLIC_OTEL_ENDPOINT;
  if (!endpoint) {
    initialised = true;
    return;
  }

  const exporter = new OTLPTraceExporter({
    url: `${endpoint.replace(/\/$/, '')}/v1/traces`
  });

  const provider = new TracerProvider({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: BROWSER_SERVICE_NAME,
      [ATTR_SERVICE_VERSION]: process.env.NEXT_PUBLIC_SERVICE_VERSION ?? '0.0.0',
      'service.namespace': 'quran-project'
    }),
    spanProcessors: [new BatchSpanProcessor({ exporter })]
  });

  trace.setGlobalTracerProvider(provider);
  context.setGlobalContextManager(new StackContextManager().enable());
  propagation.setGlobalPropagator(
    new CompositePropagator({
      propagators: [new W3CTraceContextPropagator(), new W3CBaggagePropagator()]
    })
  );
  initialised = true;
};

// Resolved per call: getTracer returns the no-op tracer until initWebTelemetry
// registers a provider.
export const getWebTracer = (): Tracer => trace.getTracer('quran-web-ui');

export const __resetForTests = (): void => {
  initialised = false;
};
