-- Boards are created by the site owner, not by the reusable admin template.
-- Remove only untouched rows created by the old template seed. A board that has
-- been edited, given fields, or used for posts is kept intact.
DELETE FROM boards
WHERE slug IN ('notice', 'faq', 'case', 'activity')
  AND created_at = 0
  AND updated_at = 0
  AND NOT EXISTS (SELECT 1 FROM posts WHERE posts.board = boards.slug)
  AND NOT EXISTS (SELECT 1 FROM board_fields WHERE board_fields.board_slug = boards.slug);

PRAGMA optimize;
