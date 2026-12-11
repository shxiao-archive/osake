import type {
  Difficulty,
  FlavorTagGroup,
  FlavorTagId,
  GlassType,
  IceType,
  IngredientCategory,
  Method,
} from "@/types/cocktail";

export const CATEGORY_META: Record<
  IngredientCategory,
  { label: string; color: string; bg: string; border: string }
> = {
  "base-spirit": {
    label: "基酒",
    color: "#D4A35E",
    bg: "rgba(212, 163, 94, 0.14)",
    border: "rgba(212, 163, 94, 0.32)",
  },
  liqueur: {
    label: "利口酒",
    color: "#C26D4A",
    bg: "rgba(194, 109, 74, 0.14)",
    border: "rgba(194, 109, 74, 0.32)",
  },
  "fortified-wine": {
    label: "加烈酒 / 味美思",
    color: "#B85D6F",
    bg: "rgba(158, 74, 91, 0.18)",
    border: "rgba(184, 93, 111, 0.35)",
  },
  juice: {
    label: "果汁 / 柑橘",
    color: "#8DB064",
    bg: "rgba(124, 154, 86, 0.15)",
    border: "rgba(141, 176, 100, 0.32)",
  },
  syrup: {
    label: "糖浆",
    color: "#D4B85E",
    bg: "rgba(200, 169, 81, 0.14)",
    border: "rgba(212, 184, 94, 0.32)",
  },
  bitters: {
    label: "苦精",
    color: "#B58363",
    bg: "rgba(140, 98, 71, 0.18)",
    border: "rgba(181, 131, 99, 0.35)",
  },
  mixer: {
    label: "苏打 / 调饮水",
    color: "#76A1B5",
    bg: "rgba(94, 131, 148, 0.16)",
    border: "rgba(118, 161, 181, 0.32)",
  },
  pantry: {
    label: "常备辅料",
    color: "#A69F91",
    bg: "rgba(166, 159, 145, 0.12)",
    border: "rgba(166, 159, 145, 0.25)",
  },
};

export const CATEGORY_ORDER: IngredientCategory[] = [
  "base-spirit",
  "liqueur",
  "fortified-wine",
  "juice",
  "syrup",
  "bitters",
  "mixer",
  "pantry",
];

export const METHOD_LABELS: Record<Method, string> = {
  shake: "摇和 Shake",
  stir: "搅拌 Stir",
  build: "直调 Build",
  blend: "搅打 Blend",
  throw: "拉调 Throw",
  roll: "滚兑 Roll",
};

export const METHOD_SHORT: Record<Method, string> = {
  shake: "摇和",
  stir: "搅拌",
  build: "直调",
  blend: "搅打",
  throw: "拉调",
  roll: "滚兑",
};

export const GLASS_LABELS: Record<GlassType, string> = {
  rocks: "古典杯",
  coupe: "碟形香槟杯",
  martini: "马天尼杯",
  highball: "高球杯",
  collins: "柯林斯杯",
  "nick-and-nora": "尼克与诺拉杯",
  flute: "笛形香槟杯",
  "copper-mug": "铜杯",
  hurricane: "飓风杯",
  tiki: "提基杯",
};

export const ICE_LABELS: Record<IceType, string> = {
  "large-cube": "大冰块",
  cubes: "方块冰",
  crushed: "碎冰",
  neat: "纯饮无冰",
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "简单",
  medium: "中等",
  hard: "进阶",
};

export interface FlavorTagMeta {
  id: FlavorTagId;
  label: string;
  en: string;
  group: FlavorTagGroup;
}

export const FLAVOR_TAGS: FlavorTagMeta[] = [
  // 口感与酒体 Taste & Body
  { id: "dry", label: "干爽", en: "Dry", group: "taste" },
  { id: "tart", label: "酸爽", en: "Tart", group: "taste" },
  { id: "sweet", label: "微甜", en: "Sweet", group: "taste" },
  { id: "bittersweet", label: "苦甜", en: "Bittersweet", group: "taste" },
  { id: "spirit-forward", label: "烈酒主导", en: "Spirit-forward", group: "taste" },
  { id: "effervescent", label: "气泡清爽", en: "Effervescent", group: "taste" },
  { id: "creamy", label: "绵密顺滑", en: "Creamy", group: "taste" },
  // 香气与风味 Aroma & Notes
  { id: "citrus", label: "柑橘", en: "Citrus", group: "aroma" },
  { id: "herbal", label: "草本植物", en: "Herbal", group: "aroma" },
  { id: "spiced", label: "香料辛香", en: "Spiced", group: "aroma" },
  { id: "smoky", label: "烟熏泥煤", en: "Smoky", group: "aroma" },
  { id: "floral", label: "花香", en: "Floral", group: "aroma" },
  { id: "nutty", label: "坚果杏仁", en: "Nutty", group: "aroma" },
  { id: "tropical", label: "热带果香", en: "Tropical", group: "aroma" },
  { id: "coffee", label: "咖啡烘焙", en: "Coffee", group: "aroma" },
  { id: "oaky", label: "橡木焦糖", en: "Oaky", group: "aroma" },
  { id: "minty", label: "薄荷清凉", en: "Minty", group: "aroma" },
  { id: "dried-fruit", label: "果干浆果", en: "Dried Fruit", group: "aroma" },
];

export const FLAVOR_TAG_MAP: Record<FlavorTagId, FlavorTagMeta> = Object.fromEntries(
  FLAVOR_TAGS.map((t) => [t.id, t])
) as Record<FlavorTagId, FlavorTagMeta>;

export const FLAVOR_TAG_GROUPS: { id: FlavorTagGroup; label: string }[] = [
  { id: "taste", label: "口感与酒体" },
  { id: "aroma", label: "香气与风味" },
];

export const QUICK_BASE_SPIRITS = [
  { id: "gin", label: "金酒", en: "Gin" },
  { id: "whiskey", label: "威士忌", en: "Whiskey" },
  { id: "rum", label: "朗姆酒", en: "Rum" },
  { id: "tequila", label: "龙舌兰", en: "Tequila" },
  { id: "vodka", label: "伏特加", en: "Vodka" },
  { id: "brandy", label: "白兰地", en: "Brandy" },
  { id: "non-alcoholic", label: "无酒精", en: "Mocktail" },
];

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Osake · 居家调酒志";

export const STARTER_BAR_PRESETS = [
  {
    id: "beginner-5",
    name: "新手入门（9 样）",
    description: "金酒、波本、金巴利、甜味美思 + 青柠汁、糖浆、苦精、汤力水、苏打水",
    ingredientIds: [
      "london-dry-gin",
      "bourbon",
      "campari",
      "sweet-vermouth",
      "lime-juice",
      "simple-syrup",
      "angostura-bitters",
      "tonic-water",
      "soda-water",
    ],
  },
  {
    id: "classic-home-bar",
    name: "经典居家吧台（17 样）",
    description: "覆盖内格罗尼、古典、马天尼、酸酒与高球家族",
    ingredientIds: [
      "london-dry-gin",
      "bourbon",
      "rye-whiskey",
      "white-rum",
      "blanco-tequila",
      "vodka",
      "campari",
      "cointreau",
      "sweet-vermouth",
      "dry-vermouth",
      "lime-juice",
      "lemon-juice",
      "simple-syrup",
      "angostura-bitters",
      "tonic-water",
      "soda-water",
      "ginger-beer",
    ],
  },
];

/** localStorage key for the V1 login-free user state. */
export const USER_STATE_STORAGE_KEY = "osake_user_state_v1";
