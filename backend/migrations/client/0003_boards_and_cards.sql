-- What the board and card screens have that the original diagram did not. Added so the front end can stay as designed.

-- A person's picture, as a data address (the profile page).
ALTER TABLE users ADD COLUMN photo text;

-- Boards: the description, the picked background ("s1".."g6"), and the "remind assignees after N days without
-- activity" rule (0 = off). The diagram's auto_postpone_days is a different thing and is left alone.
ALTER TABLE boards
  ADD COLUMN description   text NOT NULL DEFAULT '',
  ADD COLUMN background    text,
  ADD COLUMN reminder_days integer NOT NULL DEFAULT 6;

-- Starring a board is personal: each person has their own stars.
CREATE TABLE board_stars (
  board_id   uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board_id, user_id)
);

-- A card can have several assignees. (The diagram's single cards.assignee_id is no longer used.)
CREATE TABLE card_assignees (
  tenant_id  uuid NOT NULL,
  card_id    uuid NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, user_id),
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX card_assignees_user_idx ON card_assignees (user_id);
