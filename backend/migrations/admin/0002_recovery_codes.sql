-- Recovery codes for Platform Admins: 10 one-time codes used when the authenticator phone is lost.
-- Only a keyed hash of each code is stored, never the code itself. Not in the original diagram.
CREATE TABLE admin_recovery_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id   uuid NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  code_hash  text NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_recovery_codes_key UNIQUE (admin_id, code_hash)
);
