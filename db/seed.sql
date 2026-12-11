-- Demo fixtures for local development. The Quran text is in db/seed_quran.sql,
-- which `make db-seed` applies first.

-- The user behind apps/bff MOCK_SESSION_USER_ID, so MOCK_SESSION writes satisfy
-- the users FK.
INSERT INTO users (id, email, display_name)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'mock-user@example.com',
  'Mock User'
)
ON CONFLICT (id) DO NOTHING;

-- So the preferences card renders under MOCK_SESSION.
INSERT INTO user_preferences (user_id)
VALUES ('00000000-0000-0000-0000-000000000001')
ON CONFLICT (user_id) DO NOTHING;

-- A COMPLETED job, so /practice/1/1/result/visual-baseline-fatihah-1 renders
-- the full result page for the visual baseline.
INSERT INTO scoring_jobs (
  session_id, user_id, upload_key, surah_id, ayah_id, ayah_number,
  status, score, verdict, segments, evaluation, created_at, updated_at
) VALUES (
  'visual-baseline-fatihah-1',
  '00000000-0000-0000-0000-000000000001',
  'visual-baseline/fatihah-1-recording.webm',
  1,
  (SELECT id FROM ayahs WHERE surah_id = 1 AND ayah_number = 1),
  1,
  'COMPLETED',
  0.86,
  'A confident recitation with clear vowel lengths.',
  '[]'::jsonb,
  '{"accuracy":0.86,"fluency":0.82,"completeness":0.9,"wer":0.14,"transcript":"بسم الله الرحمن الرحيم","alignments":[{"ref_word":"بِسْمِ","hyp_word":"بِسْمِ","op":"match"},{"ref_word":"اللَّهِ","hyp_word":"اللَّهِ","op":"match"},{"ref_word":"الرَّحْمَٰنِ","hyp_word":"الرَّحْمَٰنِ","op":"match"},{"ref_word":"الرَّحِيمِ","hyp_word":"الرَّحِيمِ","op":"match"}]}'::jsonb,
  '2026-05-08T10:00:00.000Z'::timestamptz,
  '2026-05-08T10:00:00.000Z'::timestamptz
)
ON CONFLICT (session_id) DO NOTHING;
