CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS surahs (
    id              SMALLINT PRIMARY KEY,
    name_ar         TEXT        NOT NULL,
    name_en         TEXT        NOT NULL,
    revelation_place TEXT       NOT NULL,
    ayah_count      INTEGER     NOT NULL,
    metadata        JSONB       DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ayahs (
    id              BIGSERIAL PRIMARY KEY,
    surah_id        SMALLINT     NOT NULL REFERENCES surahs(id) ON DELETE CASCADE,
    ayah_number     INTEGER      NOT NULL,
    text_ar         TEXT         NOT NULL,
    text_en         TEXT,
    transliteration TEXT,
    reference_audio_key TEXT,
    metadata        JSONB        DEFAULT '{}'::jsonb,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (surah_id, ayah_number)
);

-- password_hash is nullable for the seeded mock user and OAuth-only accounts;
-- /auth/login refuses null.
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email         CITEXT UNIQUE,
    display_name  TEXT,
    password_hash TEXT,
    level         TEXT
                  CHECK (level IS NULL OR level IN ('beginner', 'intermediate', 'advanced')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Non-NULL while the account waits out its 30-day grace window before the
    -- purge job deletes it.
    deleted_at    TIMESTAMPTZ
);

-- Lets the purge job find soft-deleted rows without scanning live users.
CREATE INDEX IF NOT EXISTS users_deleted_at_idx
    ON users (deleted_at)
    WHERE deleted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_surahs_name_en_trgm ON surahs USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_ayahs_text_ar_trgm ON ayahs USING GIN (text_ar gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_ayahs_metadata_gin ON ayahs USING GIN (metadata);
