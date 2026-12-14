-- Authenticator (Microsoft Authenticator) for client users, the same way Platform Admins have it.
-- Not in the original diagram: added because the front end asks every user for a code after the password.
ALTER TABLE users
  ADD COLUMN totp_secret    text,      -- empty until the person sets up their authenticator
  ADD COLUMN totp_last_step bigint;    -- stops an authenticator code being used twice

-- 10 one-time recovery codes for each user. Only a keyed hash of each code is stored.
CREATE TABLE recovery_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash  text NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recovery_codes_key UNIQUE (user_id, code_hash)
);
