/**
 * A recording error outranks every other state: its fix is different.
 *
 * The wording differs from the visible captions, so e2e getByText locators do
 * not also match this hidden status region.
 */

export interface RecorderStatusState {
  recordingError: string | null;
  isScoringError: boolean;
  errorReasons: string[];
  isStuck: boolean;
  isAnalysing: boolean;
  isRecording: boolean;
}

export type RecorderStatusTranslator = (
  key:
    | 'idle'
    | 'recording'
    | 'analysing'
    | 'stuck'
    | 'scoringErrorGeneric'
    | 'scoringErrorWithReasons',
  values?: { reasons: string }
) => string;

export function recorderStatusMessage(s: RecorderStatusState, t: RecorderStatusTranslator): string {
  if (s.recordingError) return s.recordingError;
  if (s.isScoringError) {
    return s.errorReasons.length > 0
      ? t('scoringErrorWithReasons', { reasons: s.errorReasons.join('. ') })
      : t('scoringErrorGeneric');
  }
  if (s.isStuck) return t('stuck');
  if (s.isAnalysing) return t('analysing');
  if (s.isRecording) return t('recording');
  return t('idle');
}
