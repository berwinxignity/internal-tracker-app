-- What the card screen has that the original diagram did not: replies, likes, emoji reactions, deleted comments,
-- numbered comments and steps (the screen refers to them by number), and notes pinned on a picture.
-- Added so the front end can stay as designed.

ALTER TABLE card_comments
  ADD COLUMN seq        bigserial UNIQUE,                                   -- the number the screen uses
  ADD COLUMN reply_to   uuid REFERENCES card_comments(id) ON DELETE SET NULL,
  ADD COLUMN deleted_at timestamptz;                                        -- a deleted comment keeps its place, so replies still make sense

ALTER TABLE card_steps ADD COLUMN seq bigserial UNIQUE;

CREATE TABLE comment_likes (
  comment_id uuid NOT NULL REFERENCES card_comments(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, user_id)
);

CREATE TABLE comment_reactions (
  comment_id uuid NOT NULL REFERENCES card_comments(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (comment_id, user_id, emoji)
);

-- Numbered notes on a picture. x and y are percentages, so a pin is right at any size.
CREATE TABLE attachment_pins (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attachment_id uuid NOT NULL REFERENCES card_attachments(id) ON DELETE CASCADE,
  position      integer NOT NULL,
  x             numeric(6, 3) NOT NULL CHECK (x BETWEEN 0 AND 100),
  y             numeric(6, 3) NOT NULL CHECK (y BETWEEN 0 AND 100),
  note          text NOT NULL DEFAULT ''
);
CREATE INDEX attachment_pins_attachment_idx ON attachment_pins (attachment_id, position);
