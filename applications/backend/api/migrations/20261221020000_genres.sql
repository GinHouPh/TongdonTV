-- CR-037: Genres become first-class managed items (created from the library
-- menus; media edit only assigns existing genres by name via titles.genres).
CREATE TABLE IF NOT EXISTS genres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT '00000000-0000-0000-0000-000000000001',
  name varchar(160) NOT NULL,
  slug varchar(160) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, slug)
);

-- Seed-if-missing from distinct genre names already assigned on titles so the
-- managed set starts in sync with stored jsonb values (no renames, no loss).
INSERT INTO genres (name, slug)
SELECT DISTINCT TRIM(both FROM elem) AS name,
       LOWER(REGEXP_REPLACE(TRIM(both FROM elem), '[^a-zA-Z0-9]+', '-', 'g'))
         AS slug
FROM titles, LATERAL jsonb_array_elements_text(genres) AS elem
WHERE genres IS NOT NULL
  AND jsonb_typeof(genres) = 'array'
  AND TRIM(both FROM elem) <> ''
ON CONFLICT (tenant_id, slug) DO NOTHING;
