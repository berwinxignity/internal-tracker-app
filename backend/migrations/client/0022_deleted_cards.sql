-- A Workspace Admin can delete a card and restore it (requirements 3.4). The row is kept.

ALTER TABLE cards ADD COLUMN deleted_at timestamptz;
ALTER TABLE cards ADD COLUMN deleted_by uuid REFERENCES users(id);
