-- CR-036: per-item taxonomy on Content Studio titles. Category is a single
-- FK to the taxonomy categories table (Person > Category pattern); collection
-- membership stays canonical in collection_items and is synced by the API on
-- title create/update when metadata.collectionIds is sent. Additive only.
ALTER TABLE titles
  ADD COLUMN IF NOT EXISTS category_id uuid NULL REFERENCES categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS titles_category_idx ON titles (category_id);
