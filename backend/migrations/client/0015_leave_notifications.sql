-- Leave: one for each person at most. plan: {"card uuid": "stand-in user id"}; handovers: cards that changed hands.
CREATE TABLE member_leave (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  start_day  date NOT NULL,
  end_day    date NOT NULL,
  reason     text NOT NULL DEFAULT '',
  plan       jsonb NOT NULL DEFAULT '{}',
  handovers  jsonb NOT NULL DEFAULT '[]',
  give_back  boolean NOT NULL DEFAULT true,
  CHECK (end_day >= start_day)
);

-- What a person was told about. in_app = false: it was only emailed (kept so it is not sent twice).
CREATE TABLE notifications (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind      text NOT NULL,
  board_id  uuid NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  card_id   uuid REFERENCES cards(id) ON DELETE CASCADE,
  actor_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  in_app    boolean NOT NULL DEFAULT true,
  at        timestamptz NOT NULL DEFAULT now(),
  read_at   timestamptz
);
CREATE INDEX notifications_user_idx ON notifications (user_id, at DESC);
CREATE INDEX notifications_card_idx ON notifications (card_id, kind, at);

-- Reminders sent for a card, by hand (sent_by) or by the board's rule (sent_by empty).
CREATE TABLE card_reminders (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  card_id   uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  sent_by   uuid REFERENCES users(id) ON DELETE SET NULL,
  sent_to   text[] NOT NULL DEFAULT '{}',
  at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_reminders_card_idx ON card_reminders (card_id, at DESC);
