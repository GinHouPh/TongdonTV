-- CR-036 rollback: drop the titles.category_id column added in
-- 20261221010000_titles_category.sql (collection_items membership is untouched).
DROP INDEX IF EXISTS titles_category_idx;
ALTER TABLE titles DROP COLUMN IF EXISTS category_id;
