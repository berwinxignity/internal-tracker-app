ALTER TABLE platform_admins
  ADD COLUMN photo              text,
  ADD COLUMN time_zone          text  NOT NULL DEFAULT '',
  ADD COLUMN notification_prefs jsonb NOT NULL DEFAULT '{}';

ALTER TABLE admin_sessions ADD COLUMN user_agent text NOT NULL DEFAULT '';

-- One row: the Settings page of the Platform Admin.
CREATE TABLE platform_settings (
  id              boolean PRIMARY KEY DEFAULT true CHECK (id),
  name            text NOT NULL DEFAULT 'Internal Tracker',
  logo            text,
  time_zone       text NOT NULL DEFAULT 'Asia/Singapore',
  audit_retention text NOT NULL DEFAULT '2'
);
INSERT INTO platform_settings DEFAULT VALUES;

CREATE TABLE admin_password_resets (
  token_hash text PRIMARY KEY,
  admin_id   uuid NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_notifications (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id     uuid NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  kind         text NOT NULL,
  title        text NOT NULL,
  body         text NOT NULL,
  link_text    text NOT NULL,
  workspace_id text,                                  -- the workspace's slug; empty: the audit log
  in_app       boolean NOT NULL DEFAULT true,
  at           timestamptz NOT NULL DEFAULT now(),
  read_at      timestamptz
);
CREATE INDEX admin_notifications_idx ON admin_notifications (admin_id, at DESC);
