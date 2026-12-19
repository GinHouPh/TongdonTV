-- Revert: restore the original non-cascading FK on playback_sessions.title_id.
ALTER TABLE playback_sessions
  DROP CONSTRAINT IF EXISTS playback_sessions_title_id_fkey;

ALTER TABLE playback_sessions
  ADD CONSTRAINT playback_sessions_title_id_fkey
  FOREIGN KEY (title_id) REFERENCES titles(id);
