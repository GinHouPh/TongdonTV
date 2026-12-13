ALTER TABLE titles
  DROP COLUMN IF EXISTS related_title_ids,
  DROP COLUMN IF EXISTS cast_crew,
  DROP COLUMN IF EXISTS genres;

DROP TABLE IF EXISTS security_policies CASCADE;
