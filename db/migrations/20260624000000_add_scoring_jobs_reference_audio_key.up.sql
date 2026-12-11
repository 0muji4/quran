-- Lets the result read presign referenceAudioUrl without resolving the
-- reference again. Nullable: older rows have none.
ALTER TABLE scoring_jobs ADD COLUMN reference_audio_key TEXT;
