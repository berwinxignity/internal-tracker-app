-- Hours spent on a card, typed in by hand (asked by the user, 17 Dec 2026; not in the requirements' first scope).
-- Minutes are kept as a whole number, so that totals never pick up rounding errors.

CREATE TABLE card_time (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL,
  card_id    uuid NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id),
  minutes    integer NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
  note       text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX card_time_card_idx ON card_time (card_id, created_at);
