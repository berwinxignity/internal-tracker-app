-- Boards made before the Activity Log recorded board events are missing from it (audit item N4).
-- One "Board created" line is added for each, with the board's own date and creator. The line says it was
-- added later, and it has no IP address or browser because none was kept. Boards already in the log are skipped.
INSERT INTO audit_log (at, actor_user_id, tenant_id, action, detail)
SELECT b.created_at, b.created_by, b.tenant_id, 'board.created',
       jsonb_build_object('target', b.title, 'change', 'Board created (added later from the board record)')
  FROM boards b
 WHERE NOT EXISTS (
         SELECT 1 FROM audit_log l
          WHERE l.tenant_id = b.tenant_id AND l.action = 'board.created'
            -- By time, not by name: a board may have been renamed since.
            AND l.at BETWEEN b.created_at - interval '1 minute' AND b.created_at + interval '1 minute'
       );
