ALTER TABLE titles
  DROP COLUMN IF EXISTS author,
  DROP COLUMN IF EXISTS excerpt,
  DROP COLUMN IF EXISTS thumbnail_url,
  DROP COLUMN IF EXISTS seo_description,
  DROP COLUMN IF EXISTS trailer_url,
  DROP COLUMN IF EXISTS view_count,
  DROP COLUMN IF EXISTS notification_enabled,
  DROP COLUMN IF EXISTS upcoming,
  DROP COLUMN IF EXISTS ads_enabled,
  DROP COLUMN IF EXISTS censor_rating,
  DROP COLUMN IF EXISTS tag_ids,
  DROP COLUMN IF EXISTS related_product_ids,
  DROP COLUMN IF EXISTS asset_source_mode,
  DROP COLUMN IF EXISTS video_sources,
  DROP COLUMN IF EXISTS audio_sources,
  DROP COLUMN IF EXISTS subtitle_sources,
  DROP COLUMN IF EXISTS artwork_sources,
  DROP COLUMN IF EXISTS category_id;

DROP TABLE IF EXISTS persons;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS categories;
