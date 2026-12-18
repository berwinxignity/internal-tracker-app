-- A timer running on a card (asked by the user, 17 Dec 2026). One per person: two things are not worked on at once.
-- Kept here, not in the browser, so it keeps running when the page is closed.

CREATE TABLE card_timer (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  tenant_id  uuid NOT NULL,
  card_id    uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
