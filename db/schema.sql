-- Osake Cocktail Database Schema (PostgreSQL 16+)
-- Aligned with data.md (V2.0) & design.md (V1.0)

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Images & Attribution
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  author TEXT NOT NULL,
  license TEXT NOT NULL,
  source_url TEXT,
  width INTEGER,
  height INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Data Sources
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('S', 'A', 'B', 'C')),
  url TEXT,
  license_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Hierarchical Ingredients (parent_id tree for upward-inheritance bar matching)
CREATE TABLE IF NOT EXISTS ingredients (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES ingredients(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_zh TEXT NOT NULL,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL CHECK (
    category IN (
      'base-spirit',
      'liqueur',
      'fortified-wine',
      'juice',
      'syrup',
      'bitters',
      'mixer',
      'pantry'
    )
  ),
  abv NUMERIC(5, 2) NOT NULL DEFAULT 0,
  is_alcoholic BOOLEAN NOT NULL DEFAULT FALSE,
  is_pantry BOOLEAN NOT NULL DEFAULT FALSE,
  description_zh TEXT NOT NULL DEFAULT '',
  image_id TEXT REFERENCES images(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ingredients_parent_id ON ingredients(parent_id);
CREATE INDEX IF NOT EXISTS idx_ingredients_category ON ingredients(category);

-- 4. Cocktails (Concept layer, decoupled from specific recipe versions)
CREATE TABLE IF NOT EXISTS cocktails (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_zh TEXT NOT NULL,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  category TEXT NOT NULL,
  base_spirit_id TEXT REFERENCES ingredients(id) ON DELETE SET NULL,
  description_zh TEXT NOT NULL DEFAULT '',
  history_zh TEXT NOT NULL DEFAULT '',
  flavor_notes TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[] NOT NULL DEFAULT '{}',
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  image_id TEXT REFERENCES images(id) ON DELETE SET NULL,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'disputed', 'archived')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cocktails_base_spirit ON cocktails(base_spirit_id);
CREATE INDEX IF NOT EXISTS idx_cocktails_flavor_notes ON cocktails USING GIN (flavor_notes);
CREATE INDEX IF NOT EXISTS idx_cocktails_tags ON cocktails USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_cocktails_status ON cocktails(verification_status);

-- 5. Recipe Versions (Multiple versions per cocktail)
CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  cocktail_id TEXT NOT NULL REFERENCES cocktails(id) ON DELETE CASCADE,
  recipe_name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  creator TEXT,
  source_name TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL CHECK (
    method IN ('shake', 'stir', 'build', 'blend', 'throw', 'roll')
  ),
  steps_zh TEXT[] NOT NULL DEFAULT '{}',
  glass TEXT NOT NULL,
  ice TEXT NOT NULL CHECK (ice IN ('large-cube', 'cubes', 'crushed', 'neat')),
  garnish_zh TEXT NOT NULL DEFAULT '',
  estimated_abv NUMERIC(5, 2),
  recipe_fingerprint TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'disputed', 'archived')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upgrade path for databases created before source_name existed
ALTER TABLE recipes ADD COLUMN IF NOT EXISTS source_name TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_recipes_cocktail_id ON recipes(cocktail_id);
CREATE INDEX IF NOT EXISTS idx_recipes_fingerprint ON recipes(recipe_fingerprint);
-- Ensure at most one default recipe per cocktail
CREATE UNIQUE INDEX IF NOT EXISTS idx_recipes_one_default_per_cocktail
  ON recipes(cocktail_id)
  WHERE is_default = TRUE;

-- 6. Recipe Ingredients (Normalized ml + original raw units)
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  amount_ml NUMERIC(7, 2),
  amount_raw NUMERIC(7, 2) NOT NULL,
  unit_raw TEXT NOT NULL CHECK (
    unit_raw IN ('ml', 'oz', 'cl', 'dash', 'barspoon', 'drop', 'piece', 'top')
  ),
  is_optional BOOLEAN NOT NULL DEFAULT FALSE,
  note_zh TEXT,
  PRIMARY KEY (recipe_id, ingredient_id, sort_order)
);

CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_ing_id ON recipe_ingredients(ingredient_id);

-- 7. Recipe <-> Sources Attribution
CREATE TABLE IF NOT EXISTS recipe_sources (
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  reference_url TEXT,
  PRIMARY KEY (recipe_id, source_id)
);

-- Keep updated_at honest on every UPDATE
CREATE OR REPLACE FUNCTION osake_touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_ingredients_updated_at BEFORE UPDATE ON ingredients
  FOR EACH ROW EXECUTE FUNCTION osake_touch_updated_at();
CREATE OR REPLACE TRIGGER trg_cocktails_updated_at BEFORE UPDATE ON cocktails
  FOR EACH ROW EXECUTE FUNCTION osake_touch_updated_at();
CREATE OR REPLACE TRIGGER trg_recipes_updated_at BEFORE UPDATE ON recipes
  FOR EACH ROW EXECUTE FUNCTION osake_touch_updated_at();

-- Reject parent_id changes that would create a cycle in the ingredient tree
CREATE OR REPLACE FUNCTION osake_ingredient_no_cycle() RETURNS TRIGGER AS $$
DECLARE
  cursor_id TEXT := NEW.parent_id;
  hops INTEGER := 0;
BEGIN
  WHILE cursor_id IS NOT NULL LOOP
    IF cursor_id = NEW.id THEN
      RAISE EXCEPTION 'ingredient % cannot be its own ancestor', NEW.id;
    END IF;
    hops := hops + 1;
    IF hops > 64 THEN
      RAISE EXCEPTION 'ingredient tree deeper than 64 levels at %', NEW.id;
    END IF;
    SELECT parent_id INTO cursor_id FROM ingredients WHERE id = cursor_id;
  END LOOP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_ingredients_no_cycle BEFORE INSERT OR UPDATE OF parent_id ON ingredients
  FOR EACH ROW EXECUTE FUNCTION osake_ingredient_no_cycle();

-- Helper View: Recursive Ingredient Ancestors (for upward-inheritance bar queries)
CREATE OR REPLACE VIEW v_ingredient_ancestors AS
WITH RECURSIVE tree AS (
  SELECT id AS ingredient_id, id AS ancestor_id, 0 AS depth
  FROM ingredients
  UNION ALL
  SELECT t.ingredient_id, i.parent_id AS ancestor_id, t.depth + 1
  FROM tree t
  JOIN ingredients i ON i.id = t.ancestor_id
  WHERE i.parent_id IS NOT NULL AND t.depth < 64
)
SELECT ingredient_id, ancestor_id, depth FROM tree;
