-- Content Studio: Person/Category/Tag taxonomy + richer media metadata and
-- asset lists (Dec 2026). All additive; existing rows keep working through
-- defaults and nullable columns.

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid,
  name varchar(160) NOT NULL,
  slug varchar(160) NOT NULL,
  parent_id uuid NULL REFERENCES categories(id) ON DELETE SET NULL,
  description text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS categories_tenant_slug_idx ON categories (tenant_id, slug);
CREATE INDEX IF NOT EXISTS categories_parent_idx ON categories (parent_id);

CREATE TABLE IF NOT EXISTS tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid,
  name varchar(160) NOT NULL,
  slug varchar(160) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tags_tenant_slug_idx ON tags (tenant_id, slug);

CREATE TABLE IF NOT EXISTS persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001'::uuid,
  slug varchar(160) NOT NULL,
  name varchar(200) NOT NULL,
  author varchar(160) NULL,
  status varchar(16) NOT NULL DEFAULT 'draft',
  excerpt text NULL,
  biography text NULL,
  thumbnail_url text NULL,
  known_as varchar(200) NULL,
  place_of_birth varchar(200) NULL,
  birth_date date NULL,
  death_date date NULL,
  seo_description text NULL,
  category_id uuid NULL REFERENCES categories(id) ON DELETE SET NULL,
  tag_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  awards jsonb NOT NULL DEFAULT '[]'::jsonb,
  official_site varchar(2048) NULL,
  height varchar(64) NULL,
  personal_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS persons_tenant_slug_idx ON persons (tenant_id, slug);
CREATE INDEX IF NOT EXISTS persons_category_idx ON persons (category_id);
CREATE INDEX IF NOT EXISTS persons_status_idx ON persons (status);

ALTER TABLE titles
  ADD COLUMN IF NOT EXISTS author varchar(160) NULL,
  ADD COLUMN IF NOT EXISTS excerpt text NULL,
  ADD COLUMN IF NOT EXISTS thumbnail_url text NULL,
  ADD COLUMN IF NOT EXISTS seo_description text NULL,
  ADD COLUMN IF NOT EXISTS trailer_url text NULL,
  ADD COLUMN IF NOT EXISTS view_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS notification_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS upcoming boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ads_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS censor_rating varchar(16) NULL,
  ADD COLUMN IF NOT EXISTS tag_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS related_product_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS asset_source_mode varchar(16) NOT NULL DEFAULT 'upload',
  ADD COLUMN IF NOT EXISTS video_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS audio_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subtitle_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS artwork_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS category_id uuid NULL REFERENCES categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS titles_category_idx ON titles (category_id);
