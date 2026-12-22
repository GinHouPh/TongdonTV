-- CR-040: Live TV programme schedule storage keyed to live_tv titles.
-- Channels stay titles(type = 'live_tv') so existing slug, genres,
-- channel_number, stream_url and artwork columns stay authoritative.
CREATE TABLE IF NOT EXISTS live_tv_programmes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  channel_title_id uuid NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  title varchar(255) NOT NULL,
  description text NOT NULL DEFAULT '',
  episode varchar(80),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  is_movie boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT live_tv_programmes_window_valid CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS live_tv_programmes_channel_starts_idx
  ON live_tv_programmes(channel_title_id, starts_at, ends_at);

CREATE INDEX IF NOT EXISTS live_tv_programmes_window_idx
  ON live_tv_programmes(starts_at, ends_at);
