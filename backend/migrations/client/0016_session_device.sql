-- Which browser a session belongs to, for "Active sessions".
ALTER TABLE sessions ADD COLUMN user_agent text NOT NULL DEFAULT '';
