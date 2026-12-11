'use client';

import { SpanKind, SpanStatusCode, type AttributeValue } from '@opentelemetry/api';
import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';
import { getWebTracer } from './web-tracer';

// Attributes are the numeric values and the rating only. web-vitals/attribution
// is not imported: it would expose DOM element identifiers. The flag stops
// StrictMode double mounts from adding listeners twice.

export type WebVitalName =
  'web.vitals.lcp' | 'web.vitals.fcp' | 'web.vitals.inp' | 'web.vitals.cls' | 'web.vitals.ttfb';

let initialised = false;

const NAME_BY_METRIC: Record<string, WebVitalName> = {
  LCP: 'web.vitals.lcp',
  FCP: 'web.vitals.fcp',
  INP: 'web.vitals.inp',
  CLS: 'web.vitals.cls',
  TTFB: 'web.vitals.ttfb'
};

const trackVital = (name: WebVitalName, metric: Metric): void => {
  try {
    const attrs: Record<string, AttributeValue> = {
      'web.vitals.value': metric.value,
      'web.vitals.delta': metric.delta,
      'web.vitals.rating': metric.rating,
      'web.vitals.navigation_type': metric.navigationType
    };
    const span = getWebTracer().startSpan(name, {
      kind: SpanKind.CLIENT,
      attributes: attrs
    });
    span.setStatus({ code: SpanStatusCode.OK });
    span.end();
  } catch {
    // A telemetry failure must never break the page.
  }
};

const dispatch = (metric: Metric): void => {
  const name = NAME_BY_METRIC[metric.name];
  if (!name) return;
  trackVital(name, metric);
};

export const initWebVitals = (): void => {
  if (initialised) return;
  if (typeof window === 'undefined') return;
  initialised = true;
  onLCP(dispatch);
  onFCP(dispatch);
  onINP(dispatch);
  onCLS(dispatch);
  onTTFB(dispatch);
};

export const _resetForTesting = (): void => {
  initialised = false;
};
