export type VerificationStatus = "pending" | "verified" | "disputed" | "archived";

export type Difficulty = "easy" | "medium" | "hard";

export type Method = "shake" | "stir" | "build" | "blend" | "throw" | "roll";

export type GlassType =
  | "rocks"
  | "coupe"
  | "martini"
  | "highball"
  | "collins"
  | "nick-and-nora"
  | "flute"
  | "copper-mug"
  | "hurricane"
  | "tiki";

export type IceType = "large-cube" | "cubes" | "crushed" | "neat";

export type IngredientCategory =
  | "base-spirit"
  | "liqueur"
  | "fortified-wine"
  | "juice"
  | "syrup"
  | "bitters"
  | "mixer"
  | "pantry";

export type RawUnit =
  | "ml"
  | "oz"
  | "cl"
  | "dash"
  | "barspoon"
  | "drop"
  | "piece"
  | "top";

export type DisplayUnit = "ml" | "oz";

export type FlavorTagId =
  // Taste & Body
  | "dry"
  | "tart"
  | "sweet"
  | "bittersweet"
  | "spirit-forward"
  | "effervescent"
  | "creamy"
  // Aroma & Notes
  | "citrus"
  | "herbal"
  | "spiced"
  | "smoky"
  | "floral"
  | "nutty"
  | "tropical"
  | "coffee"
  | "oaky"
  | "minty"
  | "dried-fruit";

export type FlavorTagGroup = "taste" | "aroma";

export interface Ingredient {
  id: string;
  parent_id: string | null;
  name: string;
  name_zh: string;
  aliases: string[];
  category: IngredientCategory;
  abv: number;
  is_alcoholic: boolean;
  is_pantry?: boolean;
  description_zh: string;
}

export interface RecipeIngredient {
  ingredient_id: string;
  amount_ml: number | null;
  amount_raw: number;
  unit_raw: RawUnit;
  is_optional: boolean;
  note_zh: string | null;
}

export interface Recipe {
  id: string;
  cocktail_id: string;
  recipe_name: string;
  is_default: boolean;
  creator: string | null;
  source_name: string;
  method: Method;
  steps_zh: string[];
  glass: GlassType;
  ice: IceType;
  garnish_zh: string;
  estimated_abv: number;
  ingredients: RecipeIngredient[];
  verification_status: VerificationStatus;
}

export interface ImageAttribution {
  url: string;
  author: string;
  license: string;
  source_url?: string;
}

export interface Cocktail {
  id: string;
  name: string;
  name_zh: string;
  aliases: string[];
  category: string;
  base_spirit_id: string | null;
  description_zh: string;
  history_zh: string;
  flavor_notes: FlavorTagId[];
  tags: string[];
  difficulty: Difficulty;
  image: ImageAttribution;
  recipes: Recipe[];
  verification_status: VerificationStatus;
  featured?: boolean;
}

export interface CocktailJournalEntry {
  made: boolean;
  madeAt?: string;
  rating?: number; // 1..5
  note?: string;
  updatedAt: string;
}

export interface UserState {
  version: 1;
  unit: DisplayUnit;
  ignorePantry: boolean;
  myBarIngredientIds: string[];
  favoriteCocktailIds: string[];
  journal?: Record<string, CocktailJournalEntry>;
  updatedAt: string;
}

export interface CocktailFilterState {
  query: string;
  baseSpiritIds: string[];
  flavorNotes: FlavorTagId[];
  methods: Method[];
  glasses: GlassType[];
  difficulties: Difficulty[];
  tags: string[];
  barFilter: "all" | "makeable" | "missing-one";
  sort: "recommended" | "name";
}

/** Ingredient fields shipped to the client (description stays on the server). */
export type IngredientSummary = Omit<Ingredient, "description_zh">;
export type IngredientMap = Record<string, IngredientSummary>;

/** Recipe fields needed by cards, filtering and bar matching. */
export interface RecipeSummary {
  id: string;
  is_default: boolean;
  method: Method;
  glass: GlassType;
  estimated_abv: number;
  ingredients: Pick<RecipeIngredient, "ingredient_id" | "is_optional">[];
}

/** Cocktail fields shipped to list/grid pages (no long texts, steps or amounts). */
export type CocktailSummary = Pick<
  Cocktail,
  | "id"
  | "name"
  | "name_zh"
  | "aliases"
  | "category"
  | "base_spirit_id"
  | "flavor_notes"
  | "tags"
  | "difficulty"
  | "featured"
> & { image: Pick<ImageAttribution, "url">; recipes: RecipeSummary[] };

/** The user's bar resolved against the ingredient tree; build once, reuse for every card. */
export interface BarContext {
  ingredientMap: IngredientMap;
  satisfiedMap: Record<string, string>;
  ignorePantry: boolean;
}

export interface CocktailMatchResult<C extends CocktailSummary = Cocktail> {
  cocktail: C;
  matchedRecipe: C["recipes"][number];
  missingIngredientIds: string[];
  missingCount: number;
  satisfiedByChildMap: Record<string, string>; // recipe_ingredient_id -> user_bar_ingredient_id
}

export interface PurchaseRecommendation<C extends CocktailSummary = Cocktail> {
  ingredient: IngredientSummary;
  unlocksCount: number;
  unlockedCocktails: C[];
}
