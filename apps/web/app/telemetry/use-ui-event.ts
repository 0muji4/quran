'use client';

import { SpanKind, SpanStatusCode, type AttributeValue } from '@opentelemetry/api';
import { getWebTracer } from './web-tracer';

// Attributes must never carry user-typed strings such as an email or a
// transcript; use enum-like fields only.

export type UiEventName =
  | 'web.ui.recording_started'
  | 'web.ui.recording_stopped'
  | 'web.ui.recording_cancelled'
  | 'web.ui.suggested_clicked'
  | 'web.ui.loop_toggled'
  | 'web.ui.speed_changed'
  | 'web.ui.result_viewed';

export type UiEventAttrs = Record<string, AttributeValue>;

export const trackUiEvent = (name: UiEventName, attrs: UiEventAttrs = {}): void => {
  if (typeof window === 'undefined') return;
  try {
    const span = getWebTracer().startSpan(name, {
      kind: SpanKind.CLIENT,
      attributes: attrs
    });
    span.setStatus({ code: SpanStatusCode.OK });
    span.end();
  } catch {
    // A telemetry failure must never break the UI handler.
  }
};
