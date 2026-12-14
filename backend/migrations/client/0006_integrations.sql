-- A connection is to the whole workspace: the board is chosen for each item, not for the connection.
ALTER TABLE integrations ALTER COLUMN board_id DROP NOT NULL;
