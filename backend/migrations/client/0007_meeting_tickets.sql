-- Meetings collected from Granola, and the tickets the AI suggests from them. Nothing becomes a card
-- until a person approves it.
CREATE TABLE granola_meetings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  note_id     text NOT NULL,
  title       text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'queued',    -- queued, processing, done, failed
  attempts    integer NOT NULL DEFAULT 0,
  error       text NOT NULL DEFAULT '',
  summary     text NOT NULL DEFAULT '',          -- written by the AI
  decisions   jsonb NOT NULL DEFAULT '[]'::jsonb,
  questions   jsonb NOT NULL DEFAULT '[]'::jsonb,
  ended_at    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  analysed_at timestamptz,
  UNIQUE (tenant_id, note_id)                    -- a meeting is read once, however often Granola tells us
);

CREATE TABLE ticket_suggestions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  meeting_id       uuid NOT NULL REFERENCES granola_meetings(id) ON DELETE CASCADE,
  position         integer NOT NULL,
  title            text NOT NULL,
  description      text NOT NULL DEFAULT '',
  type             text NOT NULL,
  priority         text NOT NULL,
  due_date         date,
  owner_id         uuid REFERENCES users(id) ON DELETE SET NULL,
  owner_name       text NOT NULL DEFAULT '',     -- as said in the meeting, also when nobody matched
  board_id         uuid REFERENCES boards(id) ON DELETE SET NULL,
  existing_card_id uuid REFERENCES cards(id) ON DELETE SET NULL,
  quotes           jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings         jsonb NOT NULL DEFAULT '[]'::jsonb,
  status           text NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  card_id          uuid REFERENCES cards(id) ON DELETE SET NULL,
  decided_by       uuid REFERENCES users(id),
  decided_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_suggestions_meeting_idx ON ticket_suggestions (meeting_id, position);
