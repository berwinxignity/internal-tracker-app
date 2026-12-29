-- Invitations sent by a Workspace Admin: resends, failed emails and who revoked.
ALTER TABLE invitations
  ADD COLUMN resent_at   timestamptz[] NOT NULL DEFAULT '{}',
  ADD COLUMN send_failed boolean NOT NULL DEFAULT false,
  ADD COLUMN revoked_by  uuid REFERENCES users(id);
