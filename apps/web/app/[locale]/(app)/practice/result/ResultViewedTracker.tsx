'use client';

import { useEffect } from 'react';
import { trackUiEvent } from '../../../../telemetry/use-ui-event';

// trackUiEvent is client-only, so this fires the view event for the
// server-rendered page.

interface Props {
  surahId: string;
  ayahNumber: number;
  score: number | null;
}

export function ResultViewedTracker({ surahId, ayahNumber, score }: Props): null {
  useEffect(() => {
    trackUiEvent('web.ui.result_viewed', {
      surahId,
      ayahNumber,
      score: score ?? -1
    });
  }, [surahId, ayahNumber, score]);
  return null;
}
