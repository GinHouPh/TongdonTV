-- Rollback CR-047 TV season/episode ordering columns & indexes.
DROP INDEX IF EXISTS idx_titles_parent_episode_number;
DROP INDEX IF EXISTS idx_titles_parent_season_number;

ALTER TABLE titles
  DROP COLUMN IF EXISTS episode_number,
  DROP COLUMN IF EXISTS season_number;
