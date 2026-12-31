-- A card can be part of another card of its board, one level deep (asked by the user, 31 Dec 2026).

ALTER TABLE cards ADD COLUMN parent_id uuid REFERENCES cards(id) ON DELETE SET NULL;
CREATE INDEX cards_parent_idx ON cards (parent_id) WHERE parent_id IS NOT NULL;
