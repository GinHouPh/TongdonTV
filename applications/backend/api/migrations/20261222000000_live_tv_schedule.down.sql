-- CR-040 rollback: drop the live TV programme schedule table.
DROP INDEX IF EXISTS live_tv_programmes_window_idx;
DROP INDEX IF EXISTS live_tv_programmes_channel_starts_idx;
DROP TABLE IF EXISTS live_tv_programmes;
