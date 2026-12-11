-- Admin database ("xignity_control"): there is only one.
-- Source: "Xignity Schema - Many Clients" diagram. Defaults and CHECK rules are not in the
-- diagram; the ones below are sensible starting points (marked "assumed") for you to confirm.
-- The "_migrations" table is created by the migration runner itself.

-- Client numbers (public_ref) start at 1001, the same as the front end's /t/1001.
CREATE SEQUENCE tenant_public_ref_seq START 1001;

-- Your own staff who run the platform. Password plus authenticator code.
CREATE TABLE platform_admins (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL,
  name           text NOT NULL,
  password_hash  text NOT NULL,
  status         text NOT NULL DEFAULT 'active',      -- assumed
  totp_secret    text,
  totp_last_step bigint,                              -- stops an authenticator code being used twice
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_admins_email_key UNIQUE (email)
);

-- Who among your admins is signed in.
CREATE TABLE admin_sessions (
  token_hash text PRIMARY KEY,
  admin_id   uuid NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The register: one row for each client. db_name is that client's database.
CREATE TABLE tenants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          text NOT NULL,
  name          text NOT NULL,
  db_name       text,                                  -- empty until the client database is created
  status        text NOT NULL DEFAULT 'active',        -- assumed
  timezone      text NOT NULL DEFAULT 'UTC',           -- assumed
  support_hours text NOT NULL DEFAULT '',              -- assumed
  size_band     text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  public_ref    bigint NOT NULL DEFAULT nextval('tenant_public_ref_seq'),
  suspended_at  timestamptz,
  db_ready      boolean NOT NULL DEFAULT false,        -- true once the client database and its tables exist
  CONSTRAINT tenants_slug_key UNIQUE (slug),
  CONSTRAINT tenants_db_name_key UNIQUE (db_name),
  CONSTRAINT tenants_public_ref_key UNIQUE (public_ref)
);
ALTER SEQUENCE tenant_public_ref_seq OWNED BY tenants.public_ref;

-- Only email and client, so sign-in knows which database to open.
CREATE TABLE client_logins (
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, email)
);
CREATE INDEX client_logins_email_idx ON client_logins (email);

-- What your admins did: client created, suspended.
CREATE TABLE audit_log (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at        timestamptz NOT NULL DEFAULT now(),
  admin_id  uuid REFERENCES platform_admins(id),
  tenant_id uuid REFERENCES tenants(id),
  action    text NOT NULL,
  detail    jsonb
);
CREATE INDEX audit_log_tenant_at_idx ON audit_log (tenant_id, at DESC);
