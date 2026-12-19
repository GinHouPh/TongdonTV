ALTER TABLE titles
  DROP COLUMN IF EXISTS channel_number,
  DROP COLUMN IF EXISTS stream_url;
