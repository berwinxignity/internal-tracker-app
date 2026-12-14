-- What the Create Workspace form collects but the original diagram had no place for.
-- Added at the user's request. contact_email is the first admin's email (the invitation goes there).
ALTER TABLE tenants
  ADD COLUMN workspace_name text,                        -- empty: use "name"
  ADD COLUMN domain         text NOT NULL DEFAULT '',
  ADD COLUMN phone          text NOT NULL DEFAULT '',
  ADD COLUMN contact_name   text NOT NULL DEFAULT '',
  ADD COLUMN contact_email  text NOT NULL DEFAULT '';

-- No two clients may share a name, a domain or a contact email (capital letters do not matter).
CREATE UNIQUE INDEX tenants_name_lower_key          ON tenants (lower(name));
CREATE UNIQUE INDEX tenants_domain_lower_key        ON tenants (lower(domain))        WHERE domain <> '';
CREATE UNIQUE INDEX tenants_contact_email_lower_key ON tenants (lower(contact_email)) WHERE contact_email <> '';
