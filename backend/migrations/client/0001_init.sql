-- Client database ("xignity_control_c1001", ...): one for each client, all with these tables.
-- Source: "Xignity Schema - Many Clients" diagram. Defaults and CHECK rules are not in the
-- diagram; the ones below are sensible starting points (marked "assumed") for you to confirm.
-- Child tables repeat tenant_id and join on (id, tenant_id), so a row can never point at
-- another client's data. ON DELETE: cascade where the diagram says "c", set null for "n",
-- and the default (no action) for "a".
-- The "_migrations" table is created by the migration runner itself.

-- One row: this client's name, timezone and next card number.
CREATE TABLE tenants (
  id               uuid PRIMARY KEY,                  -- same id as in the admin register
  public_ref       bigint NOT NULL,
  slug             text NOT NULL,
  name             text NOT NULL,
  timezone         text NOT NULL,
  next_card_number integer NOT NULL DEFAULT 1,
  synced_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenants_public_ref_key UNIQUE (public_ref)
);
CREATE UNIQUE INDEX tenants_one_row ON tenants ((true));

-- The end users of this client, with their password.
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  status        text NOT NULL DEFAULT 'active',       -- assumed
  created_at    timestamptz NOT NULL DEFAULT now(),
  verified_at   timestamptz
);
CREATE UNIQUE INDEX users_email_idx ON users (lower(email));   -- assumed: one account per email

-- Role of the person: ADMIN or MEMBER.
CREATE TABLE tenant_memberships (
  tenant_id   uuid NOT NULL REFERENCES tenants(id),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_role text NOT NULL CHECK (tenant_role IN ('ADMIN', 'MEMBER')),
  status      text NOT NULL DEFAULT 'active',         -- assumed
  joined_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);
CREATE INDEX tenant_memberships_user_idx ON tenant_memberships (user_id);

-- Who is signed in right now.
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Forgot-password links.
CREATE TABLE password_resets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT password_resets_token_hash_key UNIQUE (token_hash)
);
CREATE INDEX password_resets_user_idx ON password_resets (user_id);

-- 6-digit codes sent by email.
CREATE TABLE email_codes (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose             text NOT NULL,
  email               text NOT NULL,
  user_id             uuid REFERENCES users(id),
  payload             jsonb,
  code_hash           text NOT NULL,
  expires_at          timestamptz NOT NULL,
  attempts            integer NOT NULL DEFAULT 0,
  locked_until        timestamptz,
  consumed_at         timestamptz,
  resend_count        integer NOT NULL DEFAULT 0,
  resend_window_start timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now()
);

-- A private board of tickets.
CREATE TABLE boards (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES tenants(id),
  title              text NOT NULL,
  color              text NOT NULL,
  state              text NOT NULL DEFAULT 'active',  -- assumed
  created_by         uuid REFERENCES users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  auto_postpone_days integer NOT NULL DEFAULT 0,      -- assumed: 0 = off
  CONSTRAINT boards_id_tenant_id_key UNIQUE (id, tenant_id)
);
CREATE INDEX boards_tenant_idx ON boards (tenant_id);

-- Who can open a board: MANAGER, CONTRIBUTOR or VIEWER.
CREATE TABLE board_memberships (
  tenant_id  uuid NOT NULL,
  board_id   uuid NOT NULL,
  user_id    uuid NOT NULL,
  board_role text NOT NULL CHECK (board_role IN ('MANAGER', 'CONTRIBUTOR', 'VIEWER')),
  granted_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board_id, user_id),
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, user_id) REFERENCES tenant_memberships (tenant_id, user_id)
);
CREATE INDEX board_memberships_user_idx ON board_memberships (user_id);

-- The columns of a board.
CREATE TABLE board_columns (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  board_id  uuid NOT NULL,
  name      text NOT NULL,
  position  integer NOT NULL,
  kind      text NOT NULL DEFAULT 'normal',           -- assumed
  CONSTRAINT board_columns_id_board_id_tenant_id_key UNIQUE (id, board_id, tenant_id),
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX board_columns_board_idx ON board_columns (board_id, position);

-- People following a board.
CREATE TABLE board_watches (
  board_id uuid NOT NULL,
  user_id  uuid NOT NULL,
  PRIMARY KEY (board_id, user_id),
  FOREIGN KEY (board_id, user_id) REFERENCES board_memberships (board_id, user_id) ON DELETE CASCADE
);

-- Labels.
CREATE TABLE tags (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tags_id_tenant_id_key UNIQUE (id, tenant_id),
  CONSTRAINT tags_tenant_id_title_key UNIQUE (tenant_id, title)
);

-- Sections of the knowledge base.
CREATE TABLE kb_categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title      text NOT NULL,
  position   integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kb_categories_id_tenant_id_key UNIQUE (id, tenant_id)
);
CREATE INDEX kb_categories_title_idx ON kb_categories (tenant_id, title);

-- Guides for repeated tasks.
CREATE TABLE kb_articles (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category_id      uuid REFERENCES kb_categories(id) ON DELETE SET NULL,
  title            text NOT NULL,
  body             text NOT NULL DEFAULT '',
  status           text NOT NULL DEFAULT 'draft',     -- assumed
  created_by       uuid REFERENCES users(id),
  updated_by       uuid REFERENCES users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  published_at     timestamptz,
  kind             text NOT NULL DEFAULT 'guide',     -- assumed
  pinned           boolean NOT NULL DEFAULT false,
  applies          text NOT NULL DEFAULT '',
  inputs           text NOT NULL DEFAULT '',
  template         text NOT NULL DEFAULT '',
  steps            text[] NOT NULL DEFAULT '{}',
  checks           text[] NOT NULL DEFAULT '{}',
  done_comment     text NOT NULL DEFAULT '',
  steps_changed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kb_articles_id_tenant_id_key UNIQUE (id, tenant_id)
);
CREATE INDEX kb_articles_list_idx ON kb_articles (tenant_id, status, updated_at DESC);

-- Which boards a guide applies to.
CREATE TABLE kb_article_boards (
  tenant_id  uuid NOT NULL,
  article_id uuid NOT NULL,
  board_id   uuid NOT NULL,
  PRIMARY KEY (article_id, board_id),
  FOREIGN KEY (article_id, tenant_id) REFERENCES kb_articles (id, tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX kb_article_boards_board_idx ON kb_article_boards (board_id);

-- Suggested guides that were turned down.
CREATE TABLE kb_suggestion_dismissals (
  tenant_id    uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  key          text NOT NULL,
  dismissed_by uuid REFERENCES users(id),
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, key)
);

-- The ticket itself.
CREATE TABLE cards (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  board_id        uuid NOT NULL,
  column_id       uuid NOT NULL,
  number          integer NOT NULL,                    -- the card number, taken from tenants.next_card_number
  position        integer NOT NULL,
  title           text NOT NULL,
  body            text NOT NULL DEFAULT '',
  created_by      uuid NOT NULL REFERENCES users(id),
  assignee_id     uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  closed_at       timestamptz,
  external_source text,
  external_id     text,
  external_url    text,
  priority        text NOT NULL DEFAULT 'Medium',      -- assumed: the front end uses Low / Medium / High
  due_date        date,
  CONSTRAINT cards_id_tenant_id_key UNIQUE (id, tenant_id),
  CONSTRAINT cards_tenant_id_number_key UNIQUE (tenant_id, number),
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (column_id, board_id, tenant_id) REFERENCES board_columns (id, board_id, tenant_id),
  FOREIGN KEY (board_id, assignee_id) REFERENCES board_memberships (board_id, user_id)
);
CREATE INDEX cards_board_idx ON cards (board_id, column_id, position);
CREATE INDEX cards_assignee_idx ON cards (assignee_id);
-- The same outside item (Fizzy, Gmail...) can only become a card once.
CREATE UNIQUE INDEX cards_external_uidx ON cards (tenant_id, external_source, external_id)
  WHERE external_id IS NOT NULL;

-- Conversation on a ticket.
CREATE TABLE card_comments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL,
  card_id    uuid NOT NULL,
  author_id  uuid NOT NULL REFERENCES users(id),
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at  timestamptz,
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX card_comments_card_idx ON card_comments (card_id, created_at);

-- Files and images on a ticket.
CREATE TABLE card_attachments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL,
  card_id      uuid NOT NULL,
  comment_id   uuid REFERENCES card_comments(id) ON DELETE CASCADE,
  uploader_id  uuid NOT NULL REFERENCES users(id),
  filename     text NOT NULL,
  content_type text NOT NULL,
  inline_ok    boolean NOT NULL DEFAULT false,         -- safe to show inside the page
  size         integer NOT NULL,
  data         bytea NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  card_level   boolean NOT NULL DEFAULT true,          -- assumed: false when it belongs to a comment
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX card_attachments_card_idx ON card_attachments (card_id);
CREATE INDEX card_attachments_comment_idx ON card_attachments (comment_id);

-- Checklist items.
CREATE TABLE card_steps (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  card_id   uuid NOT NULL,
  text      text NOT NULL,
  done      boolean NOT NULL DEFAULT false,
  position  integer NOT NULL,
  guide_id  uuid REFERENCES kb_articles(id) ON DELETE SET NULL,
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX card_steps_card_idx ON card_steps (card_id, position);

-- Which labels a ticket has.
CREATE TABLE card_tags (
  tenant_id  uuid NOT NULL,
  card_id    uuid NOT NULL,
  tag_id     uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, tag_id),
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id, tenant_id) REFERENCES tags (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX card_tags_tag_idx ON card_tags (tag_id);

-- Guide used on a ticket.
CREATE TABLE card_guides (
  tenant_id  uuid NOT NULL,
  card_id    uuid NOT NULL,
  article_id uuid NOT NULL,
  applied_by uuid REFERENCES users(id),
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (card_id, article_id),
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (article_id, tenant_id) REFERENCES kb_articles (id, tenant_id) ON DELETE CASCADE
);

-- History of every change to a ticket.
CREATE TABLE activity (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  card_id   uuid NOT NULL,
  board_id  uuid NOT NULL,
  actor_id  uuid REFERENCES users(id),
  kind      text NOT NULL,
  detail    jsonb,
  at        timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (card_id, tenant_id) REFERENCES cards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX activity_board_idx ON activity (board_id, at DESC);

-- Tickets a person pinned.
CREATE TABLE pins (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id    uuid NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, card_id)
);

-- What the person has already seen.
CREATE TABLE notification_state (
  tenant_id    uuid NOT NULL REFERENCES tenants(id),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

-- An invitation sent by email. Expires after 72 hours.
CREATE TABLE invitations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id),
  email       text NOT NULL,
  name        text NOT NULL,
  role        text NOT NULL,                           -- not restricted: the diagram does not list the values
  token_hash  text NOT NULL,
  expires_at  timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at  timestamptz,
  created_by  uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitations_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT invitations_token_hash_key UNIQUE (token_hash)
);
CREATE INDEX invitations_tenant_idx ON invitations (tenant_id);

-- Boards the person gets on accepting.
CREATE TABLE invitation_board_grants (
  invitation_id uuid NOT NULL,
  tenant_id     uuid NOT NULL,
  board_id      uuid NOT NULL,
  board_role    text NOT NULL CHECK (board_role IN ('MANAGER', 'CONTRIBUTOR', 'VIEWER')),
  PRIMARY KEY (invitation_id, board_id),
  FOREIGN KEY (invitation_id, tenant_id) REFERENCES invitations (id, tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE
);

-- What people in this client did.
CREATE TABLE audit_log (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at            timestamptz NOT NULL DEFAULT now(),
  actor_user_id uuid REFERENCES users(id),
  tenant_id     uuid REFERENCES tenants(id),
  action        text NOT NULL,
  detail        jsonb
);
CREATE INDEX audit_log_tenant_at_idx ON audit_log (tenant_id, at DESC);

-- A connected tool: Fizzy, Branova, Gmail.
CREATE TABLE integrations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider          text NOT NULL,
  status            text NOT NULL DEFAULT 'disconnected',  -- assumed
  account           text NOT NULL DEFAULT '',
  client_id         text NOT NULL DEFAULT '',
  client_secret_enc text,                              -- stored encrypted, never plain text
  access_token_enc  text,
  refresh_token_enc text,
  token_expires_at  timestamptz,
  board_id          uuid NOT NULL,                     -- the board that imported items land on
  connected_by      uuid NOT NULL REFERENCES users(id),
  connected_at      timestamptz,
  sync_start        timestamptz,
  cursor            text,
  last_sync_at      timestamptz,
  last_error        text,
  imported_count    integer NOT NULL DEFAULT 0,
  sync_lock_until   timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  settings          jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT integrations_tenant_id_provider_key UNIQUE (tenant_id, provider),
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE
);

-- Imported items waiting for approval.
CREATE TABLE incoming_items (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  integration_id uuid REFERENCES integrations(id) ON DELETE SET NULL,
  source         text NOT NULL,
  external_id    text NOT NULL,
  title          text NOT NULL,
  body           text NOT NULL DEFAULT '',
  url            text NOT NULL DEFAULT '',
  received_at    timestamptz NOT NULL DEFAULT now(),
  board_id       uuid NOT NULL,
  status         text NOT NULL DEFAULT 'pending',      -- assumed
  card_id        uuid,
  decided_by     uuid REFERENCES users(id),
  decided_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT incoming_items_tenant_id_source_external_id_key UNIQUE (tenant_id, source, external_id),
  FOREIGN KEY (board_id, tenant_id) REFERENCES boards (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX incoming_items_pending_idx ON incoming_items (board_id, received_at) WHERE status = 'pending';

-- A tool sign-in in progress.
CREATE TABLE oauth_states (
  state_hash     text PRIMARY KEY,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  tenant_id      uuid NOT NULL REFERENCES tenants(id),
  user_id        uuid NOT NULL REFERENCES users(id),
  verifier_enc   text NOT NULL,
  expires_at     timestamptz NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
