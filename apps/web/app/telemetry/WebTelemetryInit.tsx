'use client';

import { useEffect } from 'react';
import { initWebTelemetry } from './web-tracer';
import { initWebVitals } from './web-vitals';

// initWebTelemetry registers the TracerProvider that initWebVitals uses, so it
// runs first.
export function WebTelemetryInit(): null {
  useEffect(() => {
    initWebTelemetry();
    initWebVitals();
  }, []);
  return null;
}
