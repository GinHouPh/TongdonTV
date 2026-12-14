DROP TABLE IF EXISTS experience_appearance CASCADE;
DROP TABLE IF EXISTS experience_navigation CASCADE;
DROP INDEX IF EXISTS experience_configs_page_platform_status_idx;

ALTER TABLE experience_configs
  DROP COLUMN IF EXISTS version,
  DROP COLUMN IF EXISTS page_slug;
