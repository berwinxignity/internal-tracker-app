-- When a person closed the welcome guide shown on their first sign-in (asked by the user, 18 Dec 2026).
-- Kept on the person, not in the browser, so it is not shown again on another device.

ALTER TABLE users ADD COLUMN welcome_seen_at timestamptz;
