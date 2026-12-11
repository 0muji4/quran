-- Only the SHA-256 hash is stored, so a DB leak reveals no usable nonce.

CREATE TABLE IF NOT EXISTS auth_nonces (
    nonce_hash  TEXT         PRIMARY KEY,
    expires_at  TIMESTAMPTZ  NOT NULL
);
