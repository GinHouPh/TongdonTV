ALTER TABLE titles
  ADD COLUMN IF NOT EXISTS stream_url varchar(2048),
  ADD COLUMN IF NOT EXISTS channel_number varchar(32);
