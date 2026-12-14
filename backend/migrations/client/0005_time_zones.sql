-- The time zones people choose. Empty: none chosen, so the next level applies
-- (the person's own, else the workspace's, else the platform's).
ALTER TABLE users ADD COLUMN time_zone text NOT NULL DEFAULT '';

-- Not tenants.timezone: that one was filled in when the client was created, not chosen by anyone.
ALTER TABLE tenants ADD COLUMN workspace_time_zone text NOT NULL DEFAULT '';
