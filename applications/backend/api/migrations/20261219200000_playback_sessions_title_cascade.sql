-- Deep-scan fix: playback_sessions.title_id was the only titles FK without
-- ON DELETE CASCADE, so any title that had ever been played could not be
-- hard-deleted from Content Studio (Postgres FK violation -> generic 500).
-- Align it with media_assets / territory_rights / watch_progress / watchlists.
ALTER TABLE playback_sessions
  DROP CONSTRAINT IF EXISTS playback_sessions_title_id_fkey;

ALTER TABLE playback_sessions
  ADD CONSTRAINT playback_sessions_title_id_fkey
  FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE CASCADE;
