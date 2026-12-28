-- Notification choices of each person: {"Card overdue": {"inApp": true, "email": false}}. Missing = the default.
ALTER TABLE users ADD COLUMN notification_prefs jsonb NOT NULL DEFAULT '{}';

-- A stage keeps its own colour (1 to 6), so moving it does not change it. The Done stage has none (always green).
ALTER TABLE board_columns ADD COLUMN tone smallint;
UPDATE board_columns c SET tone = ((r.n - 1) % 6) + 1
  FROM (SELECT id, row_number() OVER (PARTITION BY board_id ORDER BY position, id) AS n
          FROM board_columns WHERE kind <> 'done') r
 WHERE c.id = r.id;
