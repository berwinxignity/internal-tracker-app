-- File contents can live in Amazon S3 instead of the database (asked by the user, 31 Dec 2026).
-- A file has its bytes here, in S3 (storage_key), or in both while it is being moved.

ALTER TABLE card_attachments ALTER COLUMN data DROP NOT NULL;
ALTER TABLE card_attachments ADD COLUMN storage_key text;
ALTER TABLE card_attachments ADD CONSTRAINT card_attachments_has_content CHECK (data IS NOT NULL OR storage_key IS NOT NULL);
