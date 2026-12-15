ALTER TABLE experience_navigation
  ADD COLUMN IF NOT EXISTS header_json jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE experience_appearance
  ADD COLUMN IF NOT EXISTS footer_json jsonb NOT NULL DEFAULT '{}'::jsonb;
