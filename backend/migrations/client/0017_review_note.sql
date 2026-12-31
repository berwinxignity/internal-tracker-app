-- What the reviewer should check, written when a card goes into a review stage (asked by the user, 31 Dec 2026).

ALTER TABLE cards ADD COLUMN review_note text NOT NULL DEFAULT '';
ALTER TABLE cards ADD COLUMN review_note_by uuid REFERENCES users(id) ON DELETE SET NULL;
