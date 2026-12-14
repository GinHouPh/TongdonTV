ALTER TABLE experience_configs
  ADD COLUMN IF NOT EXISTS page_slug varchar(80) NOT NULL DEFAULT 'home',
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS experience_configs_page_platform_status_idx
  ON experience_configs(tenant_id, page_slug, platform, status, published_at DESC);

CREATE TABLE IF NOT EXISTS experience_navigation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  platform varchar(24) NOT NULL,
  items_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status varchar(24) NOT NULL,
  version integer NOT NULL DEFAULT 1,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS experience_navigation_platform_status_idx
  ON experience_navigation(tenant_id, platform, status, published_at DESC);

CREATE TABLE IF NOT EXISTS experience_appearance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  platform varchar(24) NOT NULL,
  theme_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  popups_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status varchar(24) NOT NULL,
  version integer NOT NULL DEFAULT 1,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS experience_appearance_platform_status_idx
  ON experience_appearance(tenant_id, platform, status, published_at DESC);
