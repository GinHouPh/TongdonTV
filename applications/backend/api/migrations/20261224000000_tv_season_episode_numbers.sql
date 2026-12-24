-- Add explicit ordering numbers for TV seasons and episodes (CR-047, TASK-116).
-- Nullable add-columns: existing rows and non-episodic titles are unaffected.
ALTER TABLE titles
  ADD COLUMN IF NOT EXISTS season_number integer,
  ADD COLUMN IF NOT EXISTS episode_number integer;

-- Fast ordered hierarchy lookups per parent series/season.
CREATE INDEX IF NOT EXISTS idx_titles_parent_season_number
  ON titles (tenant_id, parent_title_id, season_number)
  WHERE type = 'season' AND parent_title_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_titles_parent_episode_number
  ON titles (tenant_id, parent_title_id, episode_number)
  WHERE type = 'episode' AND parent_title_id IS NOT NULL;
