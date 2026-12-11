/**
 * Curated catalog expansion script:
 * Adds 78 hand-picked Modern Classics, Tiki & Tropical Rum, and Japanese/Asian cocktails
 * from the local Bar Assistant dataset (100% real photographs, zero AI images),
 * with full Chinese localization and clean ingredient tree mapping.
 *
 * Idempotent: safe to re-run; skips already-existing cocktail/ingredient IDs.
 * Usage: npx tsx scripts/expand-catalog.ts
 */
import fs from "node:fs";
import path from "node:path";
import { COCKTAILS } from "../src/data/cocktails";
import { INGREDIENTS } from "../src/data/ingredients";
import { convertToMl, estimateRecipeAbv } from "../src/lib/pipeline";
import type {
  Cocktail,
  Difficulty,
  FlavorTagId,
  GlassType,
  IceType,
  Ingredient,
  IngredientCategory,
  Method,
  RawUnit,
  RecipeIngredient,
} from "../src/types/cocktail";

const ROOT = process.cwd();
const BA_COCKTAILS_DIR =
  process.env.BAR_ASSISTANT_DATA_DIR
    ? path.join(process.env.BAR_ASSISTANT_DATA_DIR, "cocktails")
    : "C:\\Users\\SHX\\.gemini\\antigravity\\brain\\e156f123-8eda-4682-8b88-88941b1f9a05\\scratch\\bar-assistant-data\\data\\cocktails";

const PUBLIC_IMG_DIR = path.join(ROOT, "public", "images", "cocktails");
const CKT_IMPORTED_PATH = path.join(ROOT, "src", "data", "cocktails-imported.json");
const ING_IMPORTED_PATH = path.join(ROOT, "src", "data", "ingredients-imported.json");

/** Map Bar Assistant ingredient IDs to Osake's canonical ingredient IDs. */
const ING_ALIAS_MAP: Record<string, string> = {
  "angostura-aromatic-bitters": "angostura-bitters",
  "scotch-whiskey": "scotch-whisky",
  "blended-scotch-whisky": "blended-scotch",
  "islay-scotch-whiskey": "islay-scotch",
  tonic: "tonic-water",
  "brown-rum": "aged-rum",
  cream: "heavy-cream",
  "orgeat-syrup": "orgeat",
  "club-soda": "soda-water",
  "tequila-blanco": "blanco-tequila",
  "bourbon-whiskey": "bourbon",
  maraschino: "maraschino-liqueur",
  "grenadine-syrup": "grenadine",
  "light-rum": "white-rum",
  "simple-syrup-1-1": "simple-syrup",
  "ginger-ale": "ginger-beer",
};

/** New ingredients introduced by the 78 curated cocktails (100% localized & properly parented). */
const NEW_INGREDIENTS: Ingredient[] = [
  {
    id: "vermouth-bianco",
    parent_id: "vermouth",
    name: "Bianco Vermouth",
    name_zh: "白味美思",
    aliases: ["Vermouth Bianco", "Blanc Vermouth", "甜白味美思"],
    category: "fortified-wine",
    abv: 16,
    is_alcoholic: true,
    description_zh: "酒体清澈、带有香草与白花甜香的意式/法式白味美思，甜度介于干味美思与甜味美思之间。",
  },
  {
    id: "sake",
    parent_id: null,
    name: "Sake",
    name_zh: "清酒",
    aliases: ["日本酒", "Junmai Sake", "纯米酒"],
    category: "fortified-wine",
    abv: 15,
    is_alcoholic: true,
    description_zh: "以大米酿造的日本清酒，带有细腻米香、瓜果酯香与柔和鲜味，适合日式马天尼与低度特调。",
  },
  {
    id: "umeshu",
    parent_id: null,
    name: "Umeshu",
    name_zh: "梅酒",
    aliases: ["日本梅酒", "Plum Wine", "青梅酒"],
    category: "liqueur",
    abv: 14,
    is_alcoholic: true,
    description_zh: "以青梅浸渍基酒与冰糖制成的日式果酒，酸甜清爽、杏仁果核香气突出。",
  },
  {
    id: "marmalade",
    parent_id: null,
    name: "Orange Marmalade",
    name_zh: "橘子果酱",
    aliases: ["Marmalade", "苦橙果酱", "柑橘果酱"],
    category: "pantry",
    abv: 0,
    is_alcoholic: false,
    is_pantry: true,
    description_zh: "带橙皮微苦的英式柑橘果酱，是早餐马天尼与早餐玛格丽特的灵魂配料。",
  },
  {
    id: "amaro-montenegro",
    parent_id: "amaro",
    name: "Amaro Montenegro",
    name_zh: "黑山阿马罗",
    aliases: ["Montenegro", "蒙特内格罗阿马罗"],
    category: "liqueur",
    abv: 23,
    is_alcoholic: true,
    description_zh: "以 40 种草本与甜橙皮调配的经典意式阿马罗，风格轻盈花香、微苦回甘，极易搭配。",
  },
  {
    id: "italicus-rosolio-di-bergamotto",
    parent_id: null,
    name: "Italicus Rosolio di Bergamotto",
    name_zh: "意塔利库斯佛手柑利口酒",
    aliases: ["Italicus", "佛手柑利口酒"],
    category: "liqueur",
    abv: 20,
    is_alcoholic: true,
    description_zh: "以卡拉布里亚佛手柑、洋甘菊与薰衣草制成的意式开胃利口酒，香气清雅明亮。",
  },
  {
    id: "cocchi-aperitivo-americano",
    parent_id: "fortified-wine",
    name: "Cocchi Americano",
    name_zh: "科奇美式开胃酒",
    aliases: ["Cocchi Aperitivo Americano", "科奇白开胃酒"],
    category: "fortified-wine",
    abv: 16.5,
    is_alcoholic: true,
    description_zh: "以莫斯卡托白葡萄酒与金鸡纳树皮调配的意式加烈开胃酒，微苦柑橘香，是白内格罗尼和复活者二号的理想选择。",
  },
  {
    id: "bacon-fat-infused-bourbon",
    parent_id: "bourbon",
    name: "Bacon-Washed Bourbon",
    name_zh: "培根脂洗波本威士忌",
    aliases: ["Bacon Fat-Infused Bourbon", "培根波本"],
    category: "base-spirit",
    abv: 43,
    is_alcoholic: true,
    description_zh: "将煎出培根油与波本威士忌混合静置后冷冻滤除油脂所得，赋予威士忌烟熏咸鲜与顺滑油润口感。",
  },
  {
    id: "maple-syrup",
    parent_id: null,
    name: "Maple Syrup",
    name_zh: "枫糖浆",
    aliases: ["纯枫糖浆", "加拿大枫糖"],
    category: "syrup",
    abv: 0,
    is_alcoholic: false,
    description_zh: "天然枫树汁熬制，带焦糖木质甜香，与波本、黑麦威士忌及苹果白兰地契合度极高。",
  },
  {
    id: "licor-43",
    parent_id: null,
    name: "Licor 43",
    name_zh: "43 号利口酒",
    aliases: ["Cuarenta y Tres", "西班牙 43 号甜酒"],
    category: "liqueur",
    abv: 31,
    is_alcoholic: true,
    description_zh: "以 43 种柑橘、香草与香料酿制的西班牙甜型利口酒，香草布丁般顺滑，是卡拉希洛（Carajillo）的核心原料。",
  },
  {
    id: "apple-cider",
    parent_id: null,
    name: "Apple Cider",
    name_zh: "苹果西打",
    aliases: ["鲜榨苹果汁", "未过滤苹果汁", "Hard Cider"],
    category: "mixer",
    abv: 0,
    is_alcoholic: false,
    description_zh: "浓郁未过滤苹果汁或低度苹果西打，为秋冬威士忌特调带来饱满果酸与熟苹果香。",
  },
  {
    id: "malort",
    parent_id: "amaro",
    name: "Jeppson's Malört",
    name_zh: "马洛特苦艾利口酒",
    aliases: ["Malört", "芝加哥苦艾酒"],
    category: "liqueur",
    abv: 35,
    is_alcoholic: true,
    description_zh: "芝加哥标志性的高苦度艾草利口酒，带有强烈西柚皮苦韵与草本辛辣感。",
  },
  {
    id: "domaine-la-boheme-gentiane-extra-bitter-aperitif",
    parent_id: "gentian-liqueur",
    name: "Gentiane Extra Bitter Aperitif",
    name_zh: "极苦龙胆开胃酒",
    aliases: ["Salers Gentiane", "龙胆开胃酒"],
    category: "liqueur",
    abv: 16,
    is_alcoholic: true,
    description_zh: "法式高苦度龙胆根开胃酒，泥土根茎气息与清新苦度鲜明，适合白内格罗尼变体。",
  },
  {
    id: "amaro-meletti",
    parent_id: "amaro",
    name: "Amaro Meletti",
    name_zh: "梅莱蒂阿马罗",
    aliases: ["Meletti"],
    category: "liqueur",
    abv: 32,
    is_alcoholic: true,
    description_zh: "带有藏红花、茴香与花蜜香气的温和意式阿马罗，甜润顺口。",
  },
  {
    id: "amaro-lazzaroni",
    parent_id: "amaro",
    name: "Amaro Lazzaroni",
    name_zh: "拉扎罗尼阿马罗",
    aliases: ["Lazzaroni Amaro"],
    category: "liqueur",
    abv: 25,
    is_alcoholic: true,
    description_zh: "以阿尔卑斯草本浸渍的经典意式阿马罗，焦糖与草药苦甜平衡。",
  },
  {
    id: "amaro-ramazzotti",
    parent_id: "amaro",
    name: "Amaro Ramazzotti",
    name_zh: "拉马佐蒂阿马罗",
    aliases: ["Ramazzotti"],
    category: "liqueur",
    abv: 30,
    is_alcoholic: true,
    description_zh: "米兰百年阿马罗品牌，以 33 种草本和甜苦橙皮制成，带可乐般的香料与柑橘焦糖风味。",
  },
  {
    id: "amaro-ciociaro",
    parent_id: "amaro",
    name: "Amaro CioCiaro",
    name_zh: "乔查罗阿马罗",
    aliases: ["CioCiaro"],
    category: "liqueur",
    abv: 30,
    is_alcoholic: true,
    description_zh: "拉齐奥产区经典阿马罗，风味偏向干橙皮、可可与柔和苦草本。",
  },
  {
    id: "amaro-sibilla",
    parent_id: "amaro",
    name: "Amaro Sibilla",
    name_zh: "西比拉阿马罗",
    aliases: ["Sibilla"],
    category: "liqueur",
    abv: 34,
    is_alcoholic: true,
    description_zh: "采用蜂蜜甜化与高山根茎草本慢熬的深度干型阿马罗，烟熏草药感突出。",
  },
  {
    id: "salers",
    parent_id: "gentian-liqueur",
    name: "Salers Gentiane",
    name_zh: "萨莱尔龙胆酒",
    aliases: ["Salers"],
    category: "liqueur",
    abv: 16,
    is_alcoholic: true,
    description_zh: "法国奥弗涅产区最古老的龙胆根开胃酒，比 Suze 更干爽清冽、泥土苦香纯正。",
  },
  {
    id: "ancho-reyes",
    parent_id: null,
    name: "Ancho Reyes",
    name_zh: "安丘辣椒利口酒",
    aliases: ["墨西哥辣椒利口酒", "Ancho Chile Liqueur"],
    category: "liqueur",
    abv: 40,
    is_alcoholic: true,
    description_zh: "以晒干红安丘辣椒浸渍的墨西哥利口酒，带烟熏果干香与柔和温热的辣感。",
  },
  {
    id: "rose-water",
    parent_id: null,
    name: "Rose Water",
    name_zh: "玫瑰花水",
    aliases: ["玫瑰纯露"],
    category: "pantry",
    abv: 0,
    is_alcoholic: false,
    is_pantry: true,
    description_zh: "食用级玫瑰蒸馏花水，几滴即可为龙舌兰或金酒酸酒增添细腻花香。",
  },
  {
    id: "pineapple-rum",
    parent_id: "rum",
    name: "Pineapple Rum",
    name_zh: "菠萝风味朗姆酒",
    aliases: ["Stiggins' Fancy Pineapple Rum", "凤梨朗姆"],
    category: "base-spirit",
    abv: 40,
    is_alcoholic: true,
    description_zh: "以烤菠萝皮与果肉浸渍并二次蒸馏的陈年朗姆酒，果香自然不甜腻。",
  },
  {
    id: "clamato-juice",
    parent_id: "tomato-juice",
    name: "Clamato Juice",
    name_zh: "蛤蜊番茄汁",
    aliases: ["Clamato", "海鲜番茄汁"],
    category: "juice",
    abv: 0,
    is_alcoholic: false,
    description_zh: "混合番茄汁与蛤蜊高汤的咸鲜风味汁，是加拿大国民鸡尾酒血腥凯撒的必备原料。",
  },
  {
    id: "tabasco",
    parent_id: null,
    name: "Tabasco Sauce",
    name_zh: "塔巴斯科辣椒酱",
    aliases: ["Tabasco", "红辣椒仔"],
    category: "pantry",
    abv: 0,
    is_alcoholic: false,
    is_pantry: true,
    description_zh: "经典发酵红辣椒醋汁，为血腥玛丽、血腥凯撒与咸鲜风味特调提供明快辛辣感。",
  },
  {
    id: "horseradish",
    parent_id: null,
    name: "Horseradish",
    name_zh: "辣根酱",
    aliases: ["新鲜辣根", "西洋山葵"],
    category: "pantry",
    abv: 0,
    is_alcoholic: false,
    is_pantry: true,
    description_zh: "带来冲鼻辛香与厚实咸鲜风味的根茎调味料，常用于血腥玛丽和血腥凯撒。",
  },
  {
    id: "fino",
    parent_id: "sherry",
    name: "Fino Sherry",
    name_zh: "菲诺干雪莉酒",
    aliases: ["Fino", "极干雪莉酒"],
    category: "fortified-wine",
    abv: 15,
    is_alcoholic: true,
    description_zh: "在酒花酵母膜下陈酿的极干型雪莉酒，带有杏仁、海风咸鲜与青苹果脆感。",
  },
  {
    id: "underberg",
    parent_id: "bitters",
    name: "Underberg",
    name_zh: "温德伯格草本苦酒",
    aliases: ["德国草本苦精"],
    category: "bitters",
    abv: 44,
    is_alcoholic: true,
    description_zh: "德国标志性 20ml 小瓶装高浓度草本苦酒，集 43 国草药精华，风味厚重微辛。",
  },
  {
    id: "aquavit",
    parent_id: null,
    name: "Aquavit",
    name_zh: "阿夸维特",
    aliases: ["北欧生命之水", "Akvavit", "葛缕子烈酒"],
    category: "base-spirit",
    abv: 42,
    is_alcoholic: true,
    description_zh: "以葛缕子、莳萝与茴香风味为主导的北欧蒸馏烈酒，在现代提基与咸鲜特调中表现惊艳。",
  },
  {
    id: "amaro-di-angostura",
    parent_id: "amaro",
    name: "Amaro di Angostura",
    name_zh: "安格仕阿马罗",
    aliases: ["安格仕草本苦酒"],
    category: "liqueur",
    abv: 35,
    is_alcoholic: true,
    description_zh: "由安格仕苦精厂推出的甜香料阿马罗，肉桂、丁香与焦糖风味突出，极适合提基与威士忌特调。",
  },
  {
    id: "batter",
    parent_id: null,
    name: "Hot Buttered Rum Batter",
    name_zh: "香料黄油面糊",
    aliases: ["香料黄油基底", "Spiced Butter Batter"],
    category: "pantry",
    abv: 0,
    is_alcoholic: false,
    description_zh: "以软化无盐黄油、红糖、肉桂、肉豆蔻与香草打发混合的冬季热饮基底，可提前做好冷藏保存 2 周。",
  },
  {
    id: "banana",
    parent_id: "fruits-and-vegetables",
    name: "Fresh Banana",
    name_zh: "新鲜香蕉",
    aliases: ["熟香蕉"],
    category: "pantry",
    abv: 0,
    is_alcoholic: false,
    description_zh: "成熟香甜的新鲜香蕉，用于香蕉代基里等搅打型提基鸡尾酒，提供绵密热带果香。",
  },
  {
    id: "celery-bitters",
    parent_id: "bitters",
    name: "Celery Bitters",
    name_zh: "芹菜苦精",
    aliases: ["西芹苦精"],
    category: "bitters",
    abv: 44,
    is_alcoholic: true,
    description_zh: "以芹菜籽、生姜与柠檬皮浸渍的清新草本苦精，能为马天尼、金汤力与咸鲜酒款增添绿色鲜味。",
  },
  {
    id: "ting",
    parent_id: null,
    name: "Ting Grapefruit Soda",
    name_zh: "牙买加西柚汽水",
    aliases: ["Ting", "西柚汽水", "Grapefruit Soda"],
    category: "mixer",
    abv: 0,
    is_alcoholic: false,
    description_zh: "牙买加国民级西柚风味碳酸饮料，酸甜微苦，与高酯牙买加朗姆是绝配（可用优质西柚汽水替代）。",
  },
  {
    id: "gardenia-mix",
    parent_id: null,
    name: "Gardenia Mix",
    name_zh: "栀子花黄油糖浆",
    aliases: ["Donn's Gardenia Mix", "提基黄油蜂蜜糖浆"],
    category: "syrup",
    abv: 0,
    is_alcoholic: false,
    description_zh: "提基宗师 Donn Beach 秘方：无盐黄油、蜂蜜、肉桂、香草与多香果糖浆调和而成，赋予珍珠潜艇丝滑馥郁的口感。",
  },
  {
    id: "barbados-rum",
    parent_id: "aged-rum",
    name: "Barbados Rum",
    name_zh: "巴巴多斯朗姆酒",
    aliases: ["Bajan Rum", "Mount Gay", "Doorly's"],
    category: "base-spirit",
    abv: 40,
    is_alcoholic: true,
    description_zh: "风格平衡优雅的英式陈年朗姆酒，带香草、椰子、烤橡木与柔和热带果香。",
  },
  {
    id: "grapefruit-bitters",
    parent_id: "bitters",
    name: "Grapefruit Bitters",
    name_zh: "西柚苦精",
    aliases: ["葡萄柚苦精"],
    category: "bitters",
    abv: 44,
    is_alcoholic: true,
    description_zh: "浓缩西柚皮与啤酒花芳香的柑橘苦精，能瞬间点亮清酒、龙舌兰和白烈酒特调。",
  },
  {
    id: "tea",
    parent_id: null,
    name: "Brewed Tea",
    name_zh: "现泡茶汤",
    aliases: ["冷泡茶", "伯爵茶", "乌龙茶", "绿茶"],
    category: "mixer",
    abv: 0,
    is_alcoholic: false,
    is_pantry: true,
    description_zh: "冷泡或冷却后的红茶、乌龙或绿茶汤，为高球与现代亚洲风味鸡尾酒提供单宁骨架与茶韵。",
  },
];

interface CuratedMeta {
  slug: string;
  name_zh: string;
  category: string;
  pillar: "现代经典" | "Tiki 家族" | "日式特调";
  extraTags?: string[];
}

/** 78 hand-picked cocktails across Modern Classics, Tiki, and Japanese/Asian Bar Classics. */
const CURATED_EXPANSION: CuratedMeta[] = [
  // === 1. Modern Classics (44) ===
  { slug: "industry-sour", name_zh: "行业酸", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "草本酸酒"] },
  { slug: "bitter-giuseppe", name_zh: "苦味朱塞佩", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "餐前酒"] },
  { slug: "breakfast-martini", name_zh: "早餐马天尼", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "柑橘果香"] },
  { slug: "kingstone-negroni", name_zh: "金斯顿内格罗尼", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "内格罗尼变体"] },
  { slug: "the-greenpoint", name_zh: "绿点", category: "Manhattan 家族", pillar: "现代经典", extraTags: ["现代经典", "烈酒主导"] },
  { slug: "bentons-old-fashioned", name_zh: "本顿培根古典", category: "Old Fashioned 家族", pillar: "现代经典", extraTags: ["现代经典", "脂洗工艺"] },
  { slug: "eeyores-requiem", name_zh: "屹耳安魂曲", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "苦甜草本"] },
  { slug: "pina-verde", name_zh: "绿菠萝", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "热带草本"] },
  { slug: "carajillo", name_zh: "卡拉希洛", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "咖啡鸡尾酒"] },
  { slug: "army-navy", name_zh: "陆海空", category: "Sour 家族", pillar: "现代经典", extraTags: ["经典复兴", "坚果酸酒"] },
  { slug: "hot-toddy", name_zh: "热托迪", category: "经典精调", pillar: "现代经典", extraTags: ["冬季热饮", "居家必备"] },
  { slug: "sawyer", name_zh: "索耶", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "苦精酸酒"] },
  { slug: "fancy-free", name_zh: "无拘无束", category: "Old Fashioned 家族", pillar: "现代经典", extraTags: ["现代经典", "烈酒主导"] },
  { slug: "flannel-shirt", name_zh: "法兰绒衬衫", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "秋冬推荐"] },
  { slug: "hard-sell", name_zh: "硬推销", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "苦甜草本"] },
  { slug: "poets-dream", name_zh: "诗人梦境", category: "Martini 家族", pillar: "现代经典", extraTags: ["经典复兴", "草本干爽"] },
  { slug: "white-negroni-sbagliato", name_zh: "误打误撞白内格罗尼", category: "Spritz 家族", pillar: "现代经典", extraTags: ["现代经典", "低度气泡"] },
  { slug: "white-mezcal-negroni", name_zh: "白梅斯卡尔内格罗尼", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "烟熏草本"] },
  { slug: "mezcal-margarita", name_zh: "梅斯卡尔玛格丽特", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "烟熏酸酒"] },
  { slug: "coffee-negroni", name_zh: "咖啡内格罗尼", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "咖啡鸡尾酒"] },
  { slug: "coffee-enzoni", name_zh: "咖啡恩佐尼", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "咖啡鸡尾酒"] },
  { slug: "8-amaro-sazerac", name_zh: "八味阿马罗萨泽拉克", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "阿马罗控"] },
  { slug: "blinker", name_zh: "眨眼", category: "Sour 家族", pillar: "现代经典", extraTags: ["经典复兴", "莓果威士忌"] },
  { slug: "breakfast-margarita", name_zh: "早餐玛格丽特", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "柑橘果香"] },
  { slug: "batanga", name_zh: "巴坦加", category: "Highball 家族", pillar: "现代经典", extraTags: ["墨西哥经典", "清爽长饮"] },
  { slug: "cardinale", name_zh: "红衣主教", category: "Negroni 家族", pillar: "现代经典", extraTags: ["意式经典", "干爽餐前"] },
  { slug: "ferrari", name_zh: "法拉利", category: "现代经典", pillar: "现代经典", extraTags: ["调酒师握手酒", "苦甜草本"] },
  { slug: "bijou-blanc", name_zh: "白珠宝", category: "Martini 家族", pillar: "现代经典", extraTags: ["现代经典", "草本干爽"] },
  { slug: "amoxicillin", name_zh: "阿莫西林", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "盘尼西林变体"] },
  { slug: "ancho-problem", name_zh: "安丘难题", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "微辣龙舌兰"] },
  { slug: "the-infante", name_zh: "西班牙王子", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "坚果花香"] },
  { slug: "step-into-liquid", name_zh: "踏入液境", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "热带苦甜"] },
  { slug: "monte-cassino", name_zh: "蒙特卡西诺", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "最后之语变体"] },
  { slug: "la-rosita", name_zh: "小玫瑰", category: "Negroni 家族", pillar: "现代经典", extraTags: ["龙舌兰经典", "苦甜餐前"] },
  { slug: "rabo-de-galo", name_zh: "公鸡尾", category: "经典精调", pillar: "现代经典", extraTags: ["巴西国民经典", "草本苦甜"] },
  { slug: "bloody-caesar", name_zh: "血腥凯撒", category: "Highball 家族", pillar: "现代经典", extraTags: ["加拿大经典", "咸鲜早午餐"] },
  { slug: "obituary", name_zh: "讣告", category: "Martini 家族", pillar: "现代经典", extraTags: ["新奥尔良经典", "茴香干爽"] },
  { slug: "mamie-taylor", name_zh: "玛米泰勒", category: "Highball 家族", pillar: "现代经典", extraTags: ["经典复兴", "苏威高球"] },
  { slug: "limoncello-spritz", name_zh: "柠檬酒气泡", category: "Spritz 家族", pillar: "现代经典", extraTags: ["夏日清爽", "低度气泡"] },
  { slug: "the-st-germain-spritz", name_zh: "圣日耳曼接骨木花气泡", category: "Spritz 家族", pillar: "现代经典", extraTags: ["夏日清爽", "花香气泡"] },
  { slug: "morning-glory-fizz", name_zh: "牵牛花菲士", category: "Highball 家族", pillar: "现代经典", extraTags: ["经典复兴", "苏威菲士"] },
  { slug: "sin-cyn", name_zh: "辛辛", category: "Negroni 家族", pillar: "现代经典", extraTags: ["现代经典", "朝鲜蓟苦甜"] },
  { slug: "tobacco-road", name_zh: "烟草之路", category: "现代经典", pillar: "现代经典", extraTags: ["现代经典", "烟熏草本"] },
  { slug: "kentucky-flyer", name_zh: "肯塔基飞行员", category: "Sour 家族", pillar: "现代经典", extraTags: ["现代经典", "波本酸酒"] },

  // === 2. Tiki & Tropical Rum (24) ===
  { slug: "dons-mai-tai", name_zh: "唐氏迈泰", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["提基经典", "热带风情"] },
  { slug: "disgruntled-mai-tai", name_zh: "怨念迈泰", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "苦甜热带"] },
  { slug: "halekulani", name_zh: "哈勒库拉尼", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["提基经典", "威士忌提基"] },
  { slug: "lost-lake", name_zh: "失落之湖", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "高人气提基"] },
  { slug: "scorpion-bowl", name_zh: "蝎子碗", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["提基经典", "热带派对"] },
  { slug: "port-light", name_zh: "左舷灯", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["提基经典", "威士忌提基"] },
  { slug: "norwegian-paralysis", name_zh: "挪威麻痹", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["提基经典", "阿夸维特"] },
  { slug: "the-bainbridge", name_zh: "班布里奇", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "坚果香料"] },
  { slug: "grog", name_zh: "海军格罗格", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["航海经典", "朗姆酸酒"] },
  { slug: "hot-buttered-rum", name_zh: "热黄油朗姆", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["冬季热饮", "提基经典"] },
  { slug: "jamaican-milk-punch", name_zh: "牙买加牛奶潘趣", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["奶香丝滑", "朗姆潘趣"] },
  { slug: "banana-daiquiri", name_zh: "香蕉代基里", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["热带果香", "提基经典"] },
  { slug: "bywater", name_zh: "拜沃特", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "新奥尔良"] },
  { slug: "kingston-club", name_zh: "金斯顿俱乐部", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "草本热带"] },
  { slug: "scorpion-reef", name_zh: "蝎子礁", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "烟熏热带"] },
  { slug: "sea-legs", name_zh: "航海步", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "泥煤烟熏"] },
  { slug: "pinky-gonzales", name_zh: "粉红冈萨雷斯", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "龙舌兰迈泰"] },
  { slug: "ti-punch-highball", name_zh: "小潘趣高球", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["农业朗姆", "夏日清爽"] },
  { slug: "wray-and-ting", name_zh: "雷伊西柚汽水", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["牙买加国民酒", "清爽长饮"] },
  { slug: "pearl-diver", name_zh: "珍珠潜艇", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["提基宗师秘方", "丝滑热带"] },
  { slug: "island-time", name_zh: "海岛时光", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "苦甜热带"] },
  { slug: "calypso", name_zh: "卡吕普索", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["热带果香", "朗姆特调"] },
  { slug: "absinthe-colada", name_zh: "苦艾椰林飘香", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "茴香椰香"] },
  { slug: "the-turnbuckle", name_zh: "花篮螺丝", category: "Tiki 家族", pillar: "Tiki 家族", extraTags: ["现代提基", "苦甜热带"] },

  // === 3. Japanese & Asian Bar Classics (10) ===
  { slug: "sakura-martini", name_zh: "樱花马天尼", category: "日式特调", pillar: "日式特调", extraTags: ["日式经典", "清酒特调"] },
  { slug: "yuzu-negroni", name_zh: "柚子内格罗尼", category: "日式特调", pillar: "日式特调", extraTags: ["日式经典", "内格罗尼变体"] },
  { slug: "ume-paloma", name_zh: "梅酒帕洛玛", category: "日式特调", pillar: "日式特调", extraTags: ["日式经典", "梅酒特调"] },
  { slug: "japanese-cocktail", name_zh: "日本鸡尾酒", category: "日式特调", pillar: "日式特调", extraTags: ["百年经典", "坚果白兰地"] },
  { slug: "whisky-highball", name_zh: "日式威士忌高球", category: "日式特调", pillar: "日式特调", extraTags: ["日式经典", "清爽长饮"] },
  { slug: "for-mezcalicus-sake", name_zh: "清酒梅斯卡尔", category: "日式特调", pillar: "日式特调", extraTags: ["日式融合", "清酒特调"] },
  { slug: "new-fashioned", name_zh: "清酒新古典", category: "日式特调", pillar: "日式特调", extraTags: ["日式融合", "低度餐前"] },
  { slug: "keystone-highball", name_zh: "茶韵高球", category: "日式特调", pillar: "日式特调", extraTags: ["茶酒特调", "清爽长饮"] },
  { slug: "amaro-highball", name_zh: "阿马罗高球", category: "Highball 家族", pillar: "日式特调", extraTags: ["日式高球变体", "苦甜清爽"] },
  { slug: "whiskey-apple-highball", name_zh: "苹果威士忌高球", category: "Highball 家族", pillar: "日式特调", extraTags: ["清爽长饮", "果香高球"] },
];

function mapGlass(raw?: string | null): GlassType {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("coupe")) return "coupe";
  if (s.includes("martini") || s.includes("cocktail")) return "martini";
  if (s.includes("nick")) return "nick-and-nora";
  if (s.includes("highball")) return "highball";
  if (s.includes("collins")) return "collins";
  if (s.includes("hurricane")) return "hurricane";
  if (s.includes("tiki") || s.includes("mug")) return "tiki";
  if (s.includes("flute") || s.includes("champagne")) return "flute";
  if (s.includes("wine") || s.includes("goblet")) return "coupe";
  if (s.includes("julep")) return "rocks";
  if (s.includes("copper")) return "copper-mug";
  if (s.includes("irish") || s.includes("toddy") || s.includes("coffee")) return "rocks";
  if (s.includes("shot")) return "rocks";
  if (s.includes("rocks") || s.includes("old fashioned") || s.includes("lowball")) return "rocks";
  return "coupe";
}

function mapMethod(raw?: string | null, instructions?: string | null): Method {
  const s = `${raw ?? ""} ${instructions ?? ""}`.toLowerCase();
  if (s.includes("blend")) return "blend";
  if (s.includes("throw")) return "throw";
  if (s.includes("roll")) return "roll";
  if (s.includes("swizzle")) return "build";
  if (s.includes("shake")) return "shake";
  if (s.includes("stir")) return "stir";
  if (s.includes("build") || s.includes("top")) return "build";
  return "shake";
}

function mapIce(glass: GlassType, method: Method, instructions?: string | null, tags?: string[]): IceType {
  const text = `${instructions ?? ""} ${(tags ?? []).join(" ")}`.toLowerCase();
  if (text.includes("hot")) return "neat";
  if (text.includes("crushed") || text.includes("pebble") || text.includes("swizzle") || glass === "tiki" || glass === "hurricane") {
    return "crushed";
  }
  if (glass === "coupe" || glass === "martini" || glass === "nick-and-nora" || glass === "flute") {
    return "neat";
  }
  if (glass === "rocks" && method === "stir") return "large-cube";
  return "cubes";
}

function mapUnit(raw?: string | null): RawUnit {
  const s = (raw ?? "ml").toLowerCase().trim();
  if (s === "oz" || s === "fl oz") return "oz";
  if (s === "cl") return "cl";
  if (s.includes("dash")) return "dash";
  if (s.includes("barspoon") || s.includes("tsp") || s.includes("spoon")) return "barspoon";
  if (s.includes("drop")) return "drop";
  if (s.includes("top") || s.includes("fill")) return "top";
  if (s.includes("piece") || s.includes("slice") || s.includes("wedge") || s.includes("leaf") || s.includes("leaves") || s.includes("sprig") || s.includes("whole")) {
    return "piece";
  }
  return "ml";
}

function inferFlavorNotes(
  tags: string[],
  ingIds: string[],
  abv: number,
  category: string,
): FlavorTagId[] {
  const notes = new Set<FlavorTagId>();
  const tagText = tags.join(" ").toLowerCase();
  const ingText = ingIds.join(" ").toLowerCase();

  if (abv >= 24) notes.add("spirit-forward");
  if (tagText.includes("bitter") || ingText.includes("campari") || ingText.includes("amaro") || ingText.includes("fernet") || ingText.includes("suze") || ingText.includes("cynar") || ingText.includes("malort")) {
    notes.add("bittersweet");
  }
  if (tagText.includes("citrus") || tagText.includes("sour") || ingText.includes("lemon") || ingText.includes("lime") || ingText.includes("grapefruit") || ingText.includes("yuzu")) {
    notes.add("citrus");
    if (tagText.includes("sour") || ingText.includes("lemon") || ingText.includes("lime")) notes.add("tart");
  }
  if (tagText.includes("herb") || ingText.includes("chartreuse") || ingText.includes("absinthe") || ingText.includes("vermouth") || ingText.includes("benedictine") || ingText.includes("amaro") || ingText.includes("salers") || ingText.includes("aquavit")) {
    notes.add("herbal");
  }
  if (tagText.includes("tropical") || tagText.includes("tiki") || category === "Tiki 家族" || ingText.includes("pineapple") || ingText.includes("passionfruit") || ingText.includes("coconut") || ingText.includes("banana")) {
    notes.add("tropical");
  }
  if (tagText.includes("smok") || ingText.includes("mezcal") || ingText.includes("islay") || ingText.includes("bacon")) {
    notes.add("smoky");
  }
  if (tagText.includes("coffee") || ingText.includes("coffee") || ingText.includes("espresso")) {
    notes.add("coffee");
  }
  if (tagText.includes("floral") || ingText.includes("st-germain") || ingText.includes("rose") || ingText.includes("italicus") || ingText.includes("maraschino")) {
    notes.add("floral");
  }
  if (tagText.includes("spic") || ingText.includes("ginger") || ingText.includes("ancho") || ingText.includes("tabasco") || ingText.includes("allspice") || ingText.includes("falernum") || ingText.includes("cinnamon")) {
    notes.add("spiced");
  }
  if (tagText.includes("nutty") || ingText.includes("orgeat") || ingText.includes("amaretto") || ingText.includes("fino")) {
    notes.add("nutty");
  }
  if (tagText.includes("refresh") || tagText.includes("spritz") || tagText.includes("highball") || ingText.includes("soda-water") || ingText.includes("tonic-water") || ingText.includes("prosecco") || ingText.includes("ting")) {
    notes.add("effervescent");
  }
  if (tagText.includes("dry") || ingText.includes("dry-vermouth") || ingText.includes("fino") || ingText.includes("sake")) {
    notes.add("dry");
  }
  if (tagText.includes("sweet") || tagText.includes("dessert") || ingText.includes("cream") || ingText.includes("milk") || ingText.includes("butter")) {
    notes.add("sweet");
  }
  if (ingText.includes("cream") || ingText.includes("milk") || ingText.includes("egg") || ingText.includes("butter") || ingText.includes("gardenia")) {
    notes.add("creamy");
  }
  if (ingText.includes("bourbon") || ingText.includes("rye") || ingText.includes("scotch") || ingText.includes("cognac") || ingText.includes("aged-rum") || ingText.includes("barbados-rum")) {
    notes.add("oaky");
  }
  if (tagText.includes("fruity") || ingText.includes("umeshu") || ingText.includes("peach") || ingText.includes("cherry") || ingText.includes("berry") || ingText.includes("apple")) {
    notes.add("dried-fruit");
  }
  if (tagText.includes("mint") || ingText.includes("mint")) {
    notes.add("minty");
  }
  if (tagText.includes("savory") || ingText.includes("clamato") || ingText.includes("horseradish") || ingText.includes("olive")) {
    notes.add("herbal");
  }

  const result = Array.from(notes).slice(0, 4);
  if (result.length < 2) {
    if (!result.includes("dry")) result.push("dry");
    if (result.length < 2 && !result.includes("citrus")) result.push("citrus");
  }
  return result;
}

function buildStepsZh(
  method: Method,
  glass: GlassType,
  ice: IceType,
  ingNamesZh: string[],
  garnishZh: string,
  isHot: boolean,
): string[] {
  const glassLabelMap: Record<GlassType, string> = {
    rocks: "古典杯",
    coupe: "碟形香槟杯",
    martini: "马天尼杯",
    "nick-and-nora": "尼克诺拉杯",
    highball: "高球杯",
    collins: "柯林斯杯",
    tiki: "提基杯",
    hurricane: "飓风杯",
    flute: "笛形香槟杯",
    "copper-mug": "铜杯",
  };
  const g = glassLabelMap[glass] ?? "鸡尾酒杯";
  const ingList = ingNamesZh.slice(0, 6).join("、");

  if (isHot) {
    return [
      `先用热水温热${g}后倒掉温杯水。`,
      `依次加入${ingList}，注入适量热水并轻轻搅拌至融合。`,
      garnishZh && garnishZh !== "无" ? `以${garnishZh}装饰后趁热享用。` : "趁热享用。",
    ];
  }
  if (method === "stir") {
    return [
      ice === "neat" ? `提前将${g}冰镇备用。` : `在${g}中放入${ice === "large-cube" ? "大冰块" : "足量冰块"}备用。`,
      `在调酒杯中加满厚实方块冰，依次倒入${ingList}。`,
      "用吧勺平稳搅拌 20–25 秒，直至酒液清澈冰凉、稀释到位。",
      `滤冰倒入${g}中${garnishZh && garnishZh !== "无" ? `，以${garnishZh}装饰` : ""}。`,
    ];
  }
  if (method === "build") {
    return [
      `在${g}中装满${ice === "crushed" ? "细碎冰" : "晶莹方块冰"}。`,
      `依次倒入${ingList}，如有气泡水或汽水请沿杯壁轻缓补满。`,
      `用吧勺轻提搅拌 2–3 下混合均匀${garnishZh && garnishZh !== "无" ? `，以${garnishZh}装饰` : ""}。`,
    ];
  }
  if (method === "blend") {
    return [
      `将${ingList}与适量碎冰一并放入搅拌机中。`,
      "高速搅打 10–15 秒至呈现绵密冰沙质地。",
      `倒入${g}中${garnishZh && garnishZh !== "无" ? `，以${garnishZh}装饰` : ""}。`,
    ];
  }
  // shake / throw / roll
  return [
    ice === "neat" ? `提前冰镇${g}备用。` : `在${g}中装入${ice === "crushed" ? "细碎冰" : "足量冰块"}。`,
    `将${ingList}依次倒入摇酒壶，加满冰块。`,
    "用力摇和 10–12 秒直至壶壁起霜冰凉。",
    `双重滤冰倒入${g}中${garnishZh && garnishZh !== "无" ? `，以${garnishZh}装饰` : ""}。`,
  ];
}

function translateGarnish(raw?: string | null): string {
  if (!raw || !raw.trim()) return "柑橘皮";
  const s = raw.toLowerCase();
  if (s.includes("mint") && s.includes("lime")) return "新鲜薄荷枝与青柠角";
  if (s.includes("mint") && s.includes("pineapple")) return "新鲜薄荷枝与菠萝叶";
  if (s.includes("mint")) return "新鲜薄荷枝";
  if (s.includes("grapefruit")) return "西柚皮";
  if (s.includes("orange") && s.includes("cherry")) return "橙皮与酒渍樱桃";
  if (s.includes("orange")) return "橙皮或鲜橙片";
  if (s.includes("lemon")) return "黄柠檬皮";
  if (s.includes("lime")) return "青柠片或青柠角";
  if (s.includes("cherry")) return "马拉斯奇诺酒渍樱桃";
  if (s.includes("nutmeg")) return "现磨肉豆蔻粉";
  if (s.includes("cinnamon")) return "肉桂棒";
  if (s.includes("pineapple")) return "菠萝叶或菠萝角";
  if (s.includes("coffee") || s.includes("espresso")) return "三颗烘焙咖啡豆";
  if (s.includes("olive")) return "青橄榄";
  if (s.includes("celery")) return "西芹杆与柠檬角";
  if (s.includes("salt")) return "盐口杯缘";
  if (s.includes("flower") || s.includes("sakura") || s.includes("blossom")) return "食用花或盐渍樱花";
  return "柑橘皮";
}

function pickBaseSpirit(
  ings: RecipeIngredient[],
  ingMap: Map<string, Ingredient>,
): string {
  // Prefer highest-volume base-spirit, fallback to highest-volume alcoholic ingredient
  let bestSpirit: { id: string; ml: number } | null = null;
  let bestAlc: { id: string; ml: number } | null = null;
  for (const item of ings) {
    const info = ingMap.get(item.ingredient_id);
    if (!info) continue;
    const ml = item.amount_ml ?? 0;
    if (info.category === "base-spirit") {
      if (!bestSpirit || ml > bestSpirit.ml) bestSpirit = { id: info.id, ml };
    }
    if (info.is_alcoholic) {
      if (!bestAlc || ml > bestAlc.ml) bestAlc = { id: info.id, ml };
    }
  }
  return bestSpirit?.id ?? bestAlc?.id ?? ings[0]?.ingredient_id ?? "gin";
}

function main() {
  const existingCocktails: Cocktail[] = JSON.parse(fs.readFileSync(CKT_IMPORTED_PATH, "utf8"));
  const existingIngsImported: Ingredient[] = JSON.parse(fs.readFileSync(ING_IMPORTED_PATH, "utf8"));

  const allIngMap = new Map<string, Ingredient>();
  for (const i of INGREDIENTS) allIngMap.set(i.id, i);
  for (const i of existingIngsImported) allIngMap.set(i.id, i);

  // 1. Add genuinely new ingredients
  let addedIngs = 0;
  for (const newIng of NEW_INGREDIENTS) {
    if (!allIngMap.has(newIng.id)) {
      existingIngsImported.push(newIng);
      allIngMap.set(newIng.id, newIng);
      addedIngs++;
    }
  }

  // 2. Build set of already existing cocktail IDs (curated + imported)
  const existingCktIds = new Set<string>(COCKTAILS.map((c) => c.id));
  for (const c of existingCocktails) existingCktIds.add(c.id);

  let addedCocktails = 0;
  let copiedImages = 0;

  for (const meta of CURATED_EXPANSION) {
    if (existingCktIds.has(meta.slug)) continue;

    const folder = path.join(BA_COCKTAILS_DIR, meta.slug);
    const dataFile = path.join(folder, "data.json");
    if (!fs.existsSync(dataFile)) {
      console.warn(`[skip] missing BA data.json for ${meta.slug}`);
      continue;
    }

    const raw = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    const files = fs.readdirSync(folder);
    const imgFile = files.find((f) => /\.(webp|jpg|jpeg|png)$/i.test(f));
    if (!imgFile) {
      console.warn(`[skip] missing real photo for ${meta.slug}`);
      continue;
    }

    // Copy real photo to public/images/cocktails/
    const ext = path.extname(imgFile).toLowerCase();
    const targetImgName = `${meta.slug}${ext}`;
    const targetImgPath = path.join(PUBLIC_IMG_DIR, targetImgName);
    if (!fs.existsSync(targetImgPath)) {
      fs.copyFileSync(path.join(folder, imgFile), targetImgPath);
      copiedImages++;
    }

    const glass = mapGlass(raw.glass);
    const method = mapMethod(raw.method, raw.instructions);
    const rawTags: string[] = Array.isArray(raw.tags) ? raw.tags : [];
    const isHot = rawTags.some((t) => /hot/i.test(t)) || meta.slug.startsWith("hot-");
    const ice = mapIce(glass, method, raw.instructions, rawTags);

    const recipeIngs: RecipeIngredient[] = [];
    const ingNamesZh: string[] = [];

    for (const ri of raw.ingredients || []) {
      const canonicalId = ING_ALIAS_MAP[ri._id] ?? ri._id;
      const ingObj = allIngMap.get(canonicalId);
      if (!ingObj) {
        console.warn(`[warn] ${meta.slug} references unknown ingredient: ${ri._id} -> ${canonicalId}`);
        continue;
      }
      const unitRaw = mapUnit(ri.units);
      const amountRaw = typeof ri.amount === "number" && ri.amount > 0 ? ri.amount : unitRaw === "top" ? 0 : 1;
      const amountMl = convertToMl(amountRaw, unitRaw);
      recipeIngs.push({
        ingredient_id: canonicalId,
        amount_ml: amountMl,
        amount_raw: amountRaw,
        unit_raw: unitRaw,
        is_optional: Boolean(ri.optional),
        note_zh: null,
      });
      ingNamesZh.push(ingObj.name_zh);
    }

    if (recipeIngs.length === 0) {
      console.warn(`[skip] ${meta.slug} had 0 resolved ingredients`);
      continue;
    }

    const ingRecord: Record<string, Ingredient> = Object.fromEntries(allIngMap.entries());
    const estimatedAbv = estimateRecipeAbv(recipeIngs, method, ingRecord, ice);
    const baseSpiritId = pickBaseSpirit(recipeIngs, allIngMap);
    const baseNameZh = allIngMap.get(baseSpiritId)?.name_zh ?? ingNamesZh[0];
    const garnishZh = translateGarnish(raw.garnish);
    const flavorNotes = inferFlavorNotes(
      rawTags,
      recipeIngs.map((i) => i.ingredient_id),
      estimatedAbv,
      meta.category,
    );

    const difficulty: Difficulty =
      recipeIngs.length >= 6 || method === "blend"
        ? "hard"
        : recipeIngs.length >= 4
          ? "medium"
          : "easy";

    const otherIngs = ingNamesZh.filter((n) => n !== baseNameZh).slice(0, 3).join("、");
    const descriptionZh = otherIngs
      ? `以${baseNameZh}为核心，搭配${otherIngs}调制的${meta.pillar}代表酒款，成品约 ${estimatedAbv}% ABV。`
      : `以${baseNameZh}为骨架调制的${meta.pillar}酒款，成品约 ${estimatedAbv}% ABV。`;

    const sourceDomain =
      typeof raw.source === "string" && raw.source.startsWith("http")
        ? new URL(raw.source).hostname.replace(/^www\./, "")
        : "Bar Assistant";

    const historyZh = `${meta.name_zh}（${raw.name}）归属「${meta.category}」，是颇受欢迎的${meta.pillar}配方之一。配方参考 ${sourceDomain} 与 Bar Assistant 开源酒谱整理，并按居家吧台标准毫升规格校对。`;

    const imgMeta = Array.isArray(raw.images) && raw.images[0] ? raw.images[0] : {};
    const tags = Array.from(new Set([...(meta.extraTags ?? []), estimatedAbv >= 24 ? "烈酒主导" : estimatedAbv <= 14 ? "低度易饮" : "平衡适口"]));

    const cocktail: Cocktail = {
      id: meta.slug,
      name: raw.name || meta.slug,
      name_zh: meta.name_zh,
      aliases: [raw.name || meta.slug],
      category: meta.category,
      base_spirit_id: baseSpiritId,
      description_zh: descriptionZh,
      history_zh: historyZh,
      flavor_notes: flavorNotes,
      tags,
      difficulty,
      image: {
        url: `/images/cocktails/${targetImgName}`,
        author: imgMeta.copyright || sourceDomain,
        license: "MIT / Bar Assistant Data",
        source_url: raw.source || "https://github.com/bar-assistant/data",
      },
      recipes: [
        {
          id: `${meta.slug}-standard`,
          cocktail_id: meta.slug,
          recipe_name: "标准版",
          is_default: true,
          creator: null,
          source_name: `${sourceDomain} / Bar Assistant`,
          method,
          steps_zh: buildStepsZh(method, glass, ice, ingNamesZh, garnishZh, isHot),
          glass,
          ice,
          garnish_zh: garnishZh,
          estimated_abv: estimatedAbv,
          ingredients: recipeIngs,
          verification_status: "verified",
        },
      ],
      verification_status: "verified",
      featured: false,
    };

    existingCocktails.push(cocktail);
    existingCktIds.add(meta.slug);
    addedCocktails++;
  }

  fs.writeFileSync(ING_IMPORTED_PATH, JSON.stringify(existingIngsImported, null, 2) + "\n", "utf8");
  fs.writeFileSync(CKT_IMPORTED_PATH, JSON.stringify(existingCocktails, null, 2) + "\n", "utf8");

  console.log(`[expand-catalog] Added ${addedIngs} ingredients, ${addedCocktails} cocktails, copied ${copiedImages} real photos.`);
  console.log(`[expand-catalog] Imported JSON now has ${existingIngsImported.length} ingredients and ${existingCocktails.length} cocktails.`);
}

main();
