-- Admin Users (requirements 2.8): when each admin set up the authenticator, and invitations of new admins.
ALTER TABLE platform_admins ADD COLUMN mfa_since timestamptz;
UPDATE platform_admins SET mfa_since = created_at WHERE totp_secret IS NOT NULL;

-- A person becomes a platform_admins row only when they accept. The link is stored as a hash only.
CREATE TABLE admin_invitations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL,
  name        text NOT NULL,
  token_hash  text NOT NULL,
  invited_by  uuid REFERENCES platform_admins(id),
  expires_at  timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_invitations_token_key UNIQUE (token_hash)
);
CREATE UNIQUE INDEX admin_invitations_open_key ON admin_invitations (email) WHERE accepted_at IS NULL AND revoked_at IS NULL;

-- What each daily integrity check found.
CREATE TABLE audit_checks (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at     timestamptz NOT NULL DEFAULT now(),
  ok     boolean NOT NULL,
  detail jsonb NOT NULL
);

-- Tamper-evident log (requirements 2.4): each record stores a hash of its own content and of the record before it.
-- "chain" is the order of the records in that chain.
ALTER TABLE audit_log ADD COLUMN chain bigint, ADD COLUMN prev_hash text, ADD COLUMN hash text;

CREATE FUNCTION audit_log_hash(l audit_log) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT encode(sha256(convert_to(jsonb_build_array(
    l.prev_hash, l.chain, l.id, extract(epoch FROM l.at)::text, l.admin_id, l.tenant_id, l.action, l.detail)::text, 'UTF8')), 'hex')
$$;

-- The records that are already there.
DO $$
DECLARE
  row audit_log;
  number bigint := 0;
  previous text;
BEGIN
  FOR row IN SELECT * FROM audit_log ORDER BY id LOOP
    number := number + 1;
    row.chain := number;
    row.prev_hash := previous;
    previous := audit_log_hash(row);
    UPDATE audit_log SET chain = number, prev_hash = row.prev_hash, hash = previous WHERE id = row.id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX audit_log_chain_key ON audit_log (chain);

-- New records join the end of the chain. The lock makes them go one at a time.
CREATE FUNCTION audit_log_add_to_chain() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('audit_log'));
  SELECT chain, hash INTO NEW.chain, NEW.prev_hash FROM audit_log ORDER BY chain DESC LIMIT 1;
  NEW.chain := coalesce(NEW.chain, 0) + 1;
  NEW.hash := audit_log_hash(NEW);
  RETURN NEW;
END $$;
CREATE TRIGGER audit_log_chain BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_add_to_chain();

-- Append-only: a record cannot be changed or removed.
CREATE FUNCTION audit_log_refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The audit log cannot be changed';
END $$;
CREATE TRIGGER audit_log_keep BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION audit_log_refuse_change();
CREATE TRIGGER audit_log_keep_all BEFORE TRUNCATE ON audit_log FOR EACH STATEMENT EXECUTE FUNCTION audit_log_refuse_change();

-- The first record that does not fit the chain (changed, or one before it removed), or NULL when all is well.
CREATE FUNCTION audit_log_first_break() RETURNS bigint LANGUAGE sql STABLE AS $$
  SELECT min(checked.chain) FROM (
    SELECT l.chain,
           l.hash IS DISTINCT FROM audit_log_hash(l)
           OR l.prev_hash IS DISTINCT FROM lag(l.hash) OVER (ORDER BY l.chain)
           OR l.chain IS DISTINCT FROM row_number() OVER (ORDER BY l.chain) AS broken
      FROM audit_log l
  ) checked
  WHERE checked.broken
$$;
