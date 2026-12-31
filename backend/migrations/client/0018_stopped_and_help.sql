-- "Where I stopped" and "I need help" on a card (asked by the user, 31 Dec 2026).

ALTER TABLE cards ADD COLUMN stopped_note text NOT NULL DEFAULT '';
ALTER TABLE cards ADD COLUMN stopped_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE cards ADD COLUMN stopped_at timestamptz;
-- An empty help_note means nobody is asking. help_from is the person asked, help_by the one who asked.
ALTER TABLE cards ADD COLUMN help_note text NOT NULL DEFAULT '';
ALTER TABLE cards ADD COLUMN help_from uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE cards ADD COLUMN help_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE cards ADD COLUMN help_taken boolean NOT NULL DEFAULT false;
