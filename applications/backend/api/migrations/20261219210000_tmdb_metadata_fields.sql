-- Align title metadata with the TMDb movie/tv detail payloads
-- (https://developer.themoviedb.org/reference/movie-details and
-- /reference/tv-series-details). Nullable add-columns: existing rows and
-- non-imported titles are unaffected. List-valued TMDb fields live in jsonb
-- string arrays, mirroring the existing genres/cast_crew jsonb pattern.
ALTER TABLE titles
  ADD COLUMN IF NOT EXISTS year integer,
  ADD COLUMN IF NOT EXISTS runtime_minutes integer,
  ADD COLUMN IF NOT EXISTS rating numeric(3,1),
  ADD COLUMN IF NOT EXISTS vote_count integer,
  ADD COLUMN IF NOT EXISTS tmdb_id varchar(32),
  ADD COLUMN IF NOT EXISTS imdb_id varchar(32),
  ADD COLUMN IF NOT EXISTS tagline text,
  ADD COLUMN IF NOT EXISTS original_title varchar(255),
  ADD COLUMN IF NOT EXISTS original_language varchar(16),
  ADD COLUMN IF NOT EXISTS release_date date,
  ADD COLUMN IF NOT EXISTS last_air_date date,
  ADD COLUMN IF NOT EXISTS release_status varchar(64),
  ADD COLUMN IF NOT EXISTS poster_url varchar(2048),
  ADD COLUMN IF NOT EXISTS backdrop_url varchar(2048),
  ADD COLUMN IF NOT EXISTS homepage varchar(2048),
  ADD COLUMN IF NOT EXISTS budget bigint,
  ADD COLUMN IF NOT EXISTS revenue bigint,
  ADD COLUMN IF NOT EXISTS popularity numeric,
  ADD COLUMN IF NOT EXISTS origin_countries jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS production_companies jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS production_countries jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS spoken_languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS collection_name varchar(255),
  ADD COLUMN IF NOT EXISTS number_of_seasons integer,
  ADD COLUMN IF NOT EXISTS number_of_episodes integer,
  ADD COLUMN IF NOT EXISTS in_production boolean,
  ADD COLUMN IF NOT EXISTS networks jsonb NOT NULL DEFAULT '[]'::jsonb;
