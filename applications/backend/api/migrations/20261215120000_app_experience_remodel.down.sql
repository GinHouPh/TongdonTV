ALTER TABLE experience_appearance
  DROP COLUMN IF EXISTS footer_json;

ALTER TABLE experience_navigation
  DROP COLUMN IF EXISTS header_json;
