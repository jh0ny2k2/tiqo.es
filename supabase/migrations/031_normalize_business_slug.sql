-- ============================================================
-- CLEAN BUSINESS SLUGS (the /negocio/<slug> URL)
-- Whatever writes it (onboarding, API, a manual edit in the dashboard),
-- the slug is stored lowercase, without accents/spaces: "barberia-olympus".
-- Also trims the business name. Fixes existing rows.
-- ============================================================

CREATE OR REPLACE FUNCTION normalize_slug(p TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT trim(BOTH '-' FROM regexp_replace(
    translate(lower(btrim(COALESCE(p, ''))), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'),
    '[^a-z0-9]+', '-', 'g'))
$$;

CREATE OR REPLACE FUNCTION businesses_normalize_slug()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.slug := normalize_slug(NEW.slug);
  IF NEW.slug = '' THEN
    NEW.slug := 'negocio-' || left(NEW.id::text, 8);
  END IF;
  NEW.name := btrim(NEW.name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_businesses_normalize_slug ON businesses;
CREATE TRIGGER trg_businesses_normalize_slug
  BEFORE INSERT OR UPDATE OF slug, name ON businesses
  FOR EACH ROW EXECUTE FUNCTION businesses_normalize_slug();

-- Existing rows (the trigger cleans them).
UPDATE businesses SET slug = slug
WHERE slug IS DISTINCT FROM normalize_slug(slug) OR name IS DISTINCT FROM btrim(name);
