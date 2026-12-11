/**
 * Idempotent normalization pass over the imported Bar Assistant data
 * (src/data/*-imported.json): merges duplicate ingredient nodes, fixes the
 * ingredient tree, localizes names and dedupes cocktails.
 *
 * Usage: pnpm data:normalize   (then pnpm data:seed)
 */
import fs from "node:fs";
import path from "node:path";
import { FLAVOR_TAG_MAP, METHOD_SHORT } from "../src/lib/constants";
import type { Cocktail, Ingredient, IngredientCategory } from "../src/types/cocktail";

const ROOT = process.cwd();
const ING_PATH = path.join(ROOT, "src/data/ingredients-imported.json");
const CKT_PATH = path.join(ROOT, "src/data/cocktails-imported.json");

/** Duplicate / split ingredient nodes: from -> canonical id. */
export const INGREDIENT_MERGES: Record<string, string> = {
  "angostura-aromatic-bitters": "angostura-bitters",
  "scotch-whiskey": "scotch-whisky",
  tonic: "tonic-water",
  "brown-rum": "aged-rum",
  cream: "heavy-cream",
};

/** Artificial grouping nodes that only caused cross-category mismatches. */
const DELETED_GROUPS = ["beverages", "sweeteners", "aperitif", "infusions"];

type Patch = Partial<Omit<Ingredient, "id">>;

const ING_PATCHES: Record<string, Patch> = {
  dairy: { name_zh: "乳品与蛋类", aliases: ["奶制品"] },
  "orange-flower-water": { parent_id: null, category: "pantry", aliases: ["橙花纯露"], description_zh: "以苦橙花蒸馏的芳香花水，几滴即可为拉莫斯金菲士等酒款带来轻盈花香。" },
  "orange-curacao": { parent_id: "orange-liqueur", name_zh: "橙皮库拉索", aliases: ["库拉索橙酒", "Curaçao"], abv: 30, description_zh: "以库拉索岛拉哈苦橙皮制成的传统橙味利口酒，比白橙皮酒更甜润，常见于提基与古典酸酒。" },
  "triple-sec": { parent_id: "orange-liqueur", aliases: ["橙皮酒", "白库拉索", "Triple Sec"] },
  wines: { category: "fortified-wine", name_zh: "葡萄酒", aliases: ["Wine"], abv: 12, is_alcoholic: true, description_zh: "静止与起泡葡萄酒的总称，在潘趣、Spritz 与酸酒漂浮中提供酸度、单宁与果香。" },
  "rose-wine": { name_zh: "桃红葡萄酒", aliases: ["粉红葡萄酒", "Rosé"], abv: 12 },
  falernum: { aliases: ["Velvet Falernum", "法勒南"] },
  "cherry-heering": { name: "Cherry Heering", aliases: ["Heering", "樱桃白兰地"] },
  bitters: { name_zh: "苦精", aliases: ["鸡尾酒苦精", "Cocktail Bitters"], abv: 40, is_alcoholic: true, description_zh: "以草本、香料与果皮浸渍高度酒制成的浓缩芳香剂，每次仅需数滴即可收拢整杯酒的层次。" },
  galliano: { aliases: ["加利安奴"] },
  "grand-marnier": { parent_id: "orange-liqueur", aliases: ["金万利", "柑曼怡"] },
  sugar: { parent_id: null, category: "pantry", is_pantry: true, aliases: ["砂糖", "白糖", "方糖"] },
  "citrus-juice": { name_zh: "柑橘类果汁", aliases: ["柑橘汁"], description_zh: "青柠、柠檬、橙与西柚等柑橘鲜榨果汁的总称，是酸酒与高球的酸度来源。" },
  "orange-juice": { aliases: ["橙汁", "鲜橙汁"] },
  "irish-whiskey": { aliases: ["爱威", "Jameson"] },
  coffee: { parent_id: null, category: "mixer", aliases: ["美式咖啡", "滴滤咖啡"] },
  "yellow-chartreuse": { aliases: ["黄查特酒", "黄修道院酒"] },
  pisco: { aliases: ["秘鲁白兰地", "Pisco"] },
  "st-germain": { aliases: ["接骨木花利口酒", "St. Germain"] },
  "fruits-and-vegetables": { name_zh: "新鲜果蔬", aliases: ["水果", "蔬菜"], description_zh: "用于捣压、装饰或增添鲜果香气的新鲜水果、蔬菜与香草。" },
  "chilli-pepper": { category: "pantry", name_zh: "新鲜辣椒", aliases: ["辣椒", "小米辣"] },
  "creme-de": { category: "liqueur", name_zh: "法式甜利口酒", aliases: ["Crème de", "甜露酒"], abv: 20, is_alcoholic: true, description_zh: "法式 Crème de 系列甜型利口酒的总称，含糖量高、果香或香料风味鲜明。" },
  "creme-de-cacao-white": { name_zh: "白可可利口酒", aliases: ["白可可甜酒", "White Crème de Cacao"] },
  "creme-de-menthe": { aliases: ["绿薄荷甜酒"] },
  "fruit-brandy": { name_zh: "水果白兰地", aliases: ["果味白兰地"] },
  "apricot-brandy": { aliases: ["杏子利口酒"] },
  "apple-brandy": { aliases: ["卡尔瓦多斯", "Calvados", "Applejack"] },
  "sugarcane-based-spirits": { name_zh: "甘蔗烈酒", aliases: ["甘蔗蒸馏酒"] },
  cachaca: { aliases: ["卡沙萨", "Cachaça"] },
  lime: { parent_id: "lime-juice", category: "juice", aliases: ["青柠", "莱姆"] },
  lemon: { parent_id: "lemon-juice", category: "juice", aliases: ["柠檬", "黄柠檬"] },
  chambord: { aliases: ["香博"] },
  amaro: { parent_id: null, name_zh: "阿马罗", aliases: ["意式草本苦酒", "Amaro"], description_zh: "意大利草本苦味利口酒的统称，以根茎、树皮与柑橘皮浸渍，苦甜交织，常作餐后酒或鸡尾酒风味修饰。" },
  "fernet-branca": { category: "liqueur", aliases: ["菲奈特", "Fernet"] },
  "jamaican-rum": { aliases: ["牙买加朗姆"] },
  egg: { aliases: ["鸡蛋", "全蛋"] },
  "peach-liqueur": { name_zh: "桃子利口酒", aliases: ["蜜桃利口酒", "Peach Schnapps"] },
  "donns-mix": { name_zh: "唐氏调和糖浆", aliases: ["Donn's Mix", "西柚肉桂糖浆"], description_zh: "提基宗师 Donn Beach 的秘方，以西柚汁与肉桂糖浆按 2:1 调和，是僵尸等提基经典的关键风味。" },
  pernod: { name_zh: "潘诺茴香酒", aliases: ["Pernod", "茴香酒"] },
  "white-peach-puree": { name_zh: "白桃果泥", aliases: ["桃子果泥", "白桃泥"] },
  "creme-de-cacao-dark": { name_zh: "黑可可利口酒", aliases: ["深色可可甜酒", "Dark Crème de Cacao"] },
  "white-wine": { aliases: ["干白葡萄酒"] },
  "creme-de-cassis": { aliases: ["黑醋栗利口酒", "Cassis"] },
  drambuie: { aliases: ["蜂蜜威士忌利口酒"] },
  grappa: { name_zh: "格拉帕", aliases: ["果渣白兰地", "Grappa"] },
  "chamomile-liqueur": { name_zh: "洋甘菊利口酒", aliases: ["甘菊利口酒"], abv: 20, is_alcoholic: true },
  "blue-curacao": { aliases: ["蓝橙酒", "蓝库拉索"] },
  cucumber: { category: "pantry", aliases: ["黄瓜"] },
  "overproof-rum": { aliases: ["超烈朗姆酒"] },
  "coconut-syrup": { name_zh: "椰子糖浆", aliases: ["椰香糖浆"] },
  "creme-de-banane": { category: "liqueur", abv: 20, is_alcoholic: true, aliases: ["香蕉甜酒", "Banana Liqueur"] },
  "olive-brine": { aliases: ["橄榄汁", "橄榄卤水"] },
  grapes: { category: "pantry", name_zh: "新鲜葡萄", aliases: ["葡萄"] },
  basil: { category: "pantry", aliases: ["罗勒", "九层塔"] },
  "passionfruit-syrup": { name_zh: "百香果糖浆", aliases: ["西番莲糖浆"] },
  "allspice-dram": { aliases: ["多香果甜酒", "Pimento Dram"] },
  "crushed-ice": { name_zh: "碎冰", aliases: ["刨冰"], is_pantry: true, description_zh: "用于提基、朱莉普与搅打类鸡尾酒的细碎冰，可用冰袋包裹方冰敲碎自制。" },
  "rhum-agricole": { aliases: ["甘蔗汁朗姆", "Rhum Agricole"] },
  "fortified-wine": { category: "fortified-wine", name_zh: "加强型葡萄酒", aliases: ["加烈葡萄酒"], abv: 18, is_alcoholic: true, description_zh: "在发酵中或发酵后加入烈酒提升酒精度的葡萄酒，包括雪莉、波特与马德拉等。" },
  sherry: { aliases: ["雪利酒", "Sherry"] },
  "citrus-basil-syrup": { name_zh: "柑橘罗勒糖浆", aliases: ["罗勒糖浆"] },
  "angostura-cocoa-bitters": { parent_id: "bitters", name_zh: "安格仕可可苦精", aliases: ["可可苦精"] },
  cynar: { name_zh: "奇娜朝鲜蓟苦酒", aliases: ["Cynar", "朝鲜蓟苦酒"] },
  "tequila-reposado": { name_zh: "微陈龙舌兰", aliases: ["Reposado", "陈酿龙舌兰"] },
  "mole-bitters": { aliases: ["Mole 苦精"] },
  "gentian-liqueur": { name_zh: "龙胆利口酒", aliases: ["龙胆草利口酒"], abv: 16, is_alcoholic: true },
  "baileys-irish-cream": { name_zh: "百利甜酒", aliases: ["百利", "Baileys", "爱尔兰奶油利口酒"] },
  milk: { parent_id: "dairy", category: "pantry", aliases: ["牛奶", "全脂牛奶"] },
  "pineapple-syrup": { name_zh: "菠萝糖浆", aliases: ["凤梨糖浆"] },
  "activated-charcoal": { name_zh: "食用活性炭", aliases: ["竹炭粉"] },
  "lillet-rose": { name_zh: "丽叶桃红开胃酒", aliases: ["Lillet Rosé"] },
  "saline-solution": { parent_id: "salt", name_zh: "盐水溶液", aliases: ["盐水", "Saline"], is_pantry: true, description_zh: "约 1:4 的盐水溶液，滴入一两滴即可压低苦味、放大柑橘与甜味层次。" },
  "cask-proof-whiskey": { name_zh: "桶强威士忌", aliases: ["原桶强度威士忌"] },
  "tawny-port": { aliases: ["波特酒", "Port"] },
  "vanilla-vodka": { aliases: ["香草味伏特加"] },
  passoa: { name_zh: "百香果利口酒", aliases: ["Passoã", "派速雅"] },
  "jagermeister": { category: "liqueur", aliases: ["野格", "Jägermeister"] },
  "demerara-syrup": { aliases: ["德梅拉拉糖浆", "红糖糖浆"] },
  "coconut-water": { aliases: ["椰青水"] },
  strawberry: { category: "pantry", aliases: ["草莓"] },
  "vanilla-extract": { name_zh: "香草精", aliases: ["香草提取物"] },
  "navy-strength-gin": { aliases: ["海军金酒"] },
  "manzanilla-sherry": { name_zh: "曼萨尼亚雪莉酒", aliases: ["Manzanilla"] },
  "tangerine-juice": { parent_id: "citrus-juice", name_zh: "橘子汁", aliases: ["蜜橘汁"] },
  limoncello: { aliases: ["柠檬酒", "Limoncello"] },
  strega: { name_zh: "斯特雷加草本利口酒", aliases: ["女巫利口酒", "Strega"] },
  "beet-juice": { name_zh: "甜菜根汁", aliases: ["红菜头汁"] },
  "apple-juice": { aliases: ["苹果果汁"] },
  "lime-cordial": { parent_id: null, category: "syrup", name_zh: "青柠甘露", aliases: ["Lime Cordial", "青柠浓缩糖浆", "Rose's Lime"] },
  benedictine: { name_zh: "廊酒", aliases: ["本尼迪克汀", "Bénédictine", "DOM"] },
  "suze": { aliases: ["Suze", "苏滋"] },
  "amaro-averna": { aliases: ["Averna", "阿维纳"] },
  "punt-e-mes": { aliases: ["Punt e Mes"] },
  "red-wine": { aliases: ["干红"] },
  prosecco: {},
};

/** Hand-written descriptions replacing the generic import template. */
const DESC_BY_CATEGORY: Record<IngredientCategory, (i: Ingredient) => string> = {
  "base-spirit": (i) => `${i.name_zh}（${i.name}）是标准酒精度约 ${i.abv}% 的蒸馏烈酒，在鸡尾酒中担任风味骨架，决定整杯酒的主调。`,
  liqueur: (i) => `${i.name_zh}（${i.name}）是酒精度约 ${i.abv}% 的利口酒，常以 5–20 ml 的用量为酒款增添甜度与标志性香气。`,
  "fortified-wine": (i) => `${i.name_zh}（${i.name}）是酒精度约 ${i.abv}% 的葡萄酒类原料，开瓶后建议冷藏并尽快饮用，以保留新鲜果香。`,
  juice: (i) => `${i.name_zh}（${i.name}）建议现榨或冷藏保存，为鸡尾酒提供酸度、果香与清爽口感。`,
  syrup: (i) => `${i.name_zh}（${i.name}）可自制或购买成品，冷藏保存约 2–4 周，为鸡尾酒提供甜度与风味层次。`,
  bitters: (i) => `${i.name_zh}（${i.name}）是高浓度芳香苦精，每次仅需数滴，用于收拢与提亮整杯酒的香气。`,
  mixer: (i) => `${i.name_zh}（${i.name}）是无酒精调饮原料，建议冰镇后使用，用于延展酒体与增加清爽度。`,
  pantry: (i) => `${i.name_zh}（${i.name}）是常见吧台辅料，用于调味、装饰或增加口感质地。`,
};
const isTemplateDesc = (d: string) => d.includes("常用于经典与现代精调鸡尾酒配方");

/** Cocktail name localization for entries imported with English-only names. */
const COCKTAIL_ZH: Record<string, string> = {
  "long-island-ice-tea": "长岛冰茶",
  "russian-spring-punch": "俄式春日潘趣",
  vento: "威尼托",
  "20th-century": "二十世纪",
  "garibaldi-spritz": "加里波第橙光",
  "dantes-garibaldi": "但丁的加里波第",
  "bloom-no-5": "绽放五号",
  "electric-current-fizz": "电流菲士",
  "molasses-energy-balances": "糖蜜能量平衡",
  "san-luis-sour": "圣路易斯酸酒",
  "spanish-monk": "西班牙修士",
  eggnog: "蛋酒",
  "zombie-apocalypse": "僵尸末日",
  "zombie-spritz": "僵尸橙光",
  "amaretto-sour-jeffrey-morgenthaler": "杏仁酸酒（摩根塔勒版）",
  "arsenic-and-old-lace": "砒霜与旧蕾丝",
  "bourbon-renewal": "波本新生",
  "bourbon-stone-sour": "波本石头酸酒",
  "coffee-cobbler": "咖啡考布勒",
  "coffee-cocktail": "咖啡鸡尾酒",
  "nuclear-daiquiri": "核能代基里",
  "parisien-mojito": "巴黎莫吉托",
  "porn-star-martini": "百香果马天尼",
  prado: "普拉多",
  ranglum: "朗格鲁姆",
  "the-quill": "羽毛笔",
  "umami-martini": "鲜味马天尼",
  "2-to-2": "二比二",
  "andalusian-buck": "安达卢西亚霸克",
  "apapacho-cafe": "阿帕帕乔咖啡",
  "apple-amaretto-sour": "苹果杏仁酸酒",
  "artichoke-hold": "朝鲜蓟擒抱",
  "as-kingston-negroni": "金斯敦内格罗尼",
  "backsliding-presbyterian": "堕落的长老会",
  "baltimore-southside": "巴尔的摩南区",
  "bitter-mai-tai": "苦味迈泰",
  "bluebird-eggnog": "蓝鸟蛋酒",
  "bourbon-lift": "波本提升",
  "cameron-park-spritz": "卡梅伦公园橙光",
  chauncey: "昌西",
  "ciderhouse-mule": "苹果酒坊骡子",
  "clarified-new-york-sour": "澄清纽约酸",
  "death-flip": "死亡弗利普",
  doubleplusgood: "双倍加好",
  "fairy-sugar-momma": "仙女糖妈妈",
  floppydisk: "软磁盘",
  floradora: "弗洛拉多拉",
  "french-pearl": "法式珍珠",
  "frozen-margarita": "冰冻玛格丽特",
  "gin-daisy-new-school": "金酒雏菊（新派）",
  "gin-gin-mule": "金金骡子",
  "green-eyes": "绿眼睛",
  "greta-garbo": "葛丽泰·嘉宝",
  hoodwinked: "障眼法",
  "how-bout-them-salty-apples": "咸味苹果",
  humuhumunukunukuapuaa: "夏威夷扳机鱼",
  "irish-maid": "爱尔兰女仆",
  "j-tonys-kold-brew-americano": "冷萃美式鸡尾酒",
  "juliet-romeo": "朱丽叶与罗密欧",
  "lite-treason": "轻叛逆",
  "lust-for-life": "渴望生活",
  "medicina-latina": "拉丁良药",
  "navel-duties": "脐橙之责",
  "oak-kin": "橡木同族",
  "oaxaca-negroni": "瓦哈卡内格罗尼",
  "padua-paloma": "帕多瓦帕洛玛",
  "poppas-pride": "老爸的骄傲",
  "queen-of-the-rodeo": "牛仔竞技女王",
  "rabbit-szn": "兔子季",
  rattlesnake: "响尾蛇",
  "rib-tickler": "捧腹大笑",
  "risorgimento-ditalia": "意大利复兴",
  "ritz-cocktail": "丽兹鸡尾酒",
  "rome-with-a-view": "看得见风景的罗马",
  "shannon-tebays-paloma": "帕洛玛（特贝版）",
  "snake-eyes": "蛇眼",
  "south-slope": "南坡",
  "st-regis-julep": "瑞吉朱莉普",
  "strawberry-daiquiri": "草莓代基里",
  sunflower: "向日葵",
  "the-old-man-and-the-sea": "老人与海",
  "the-perfect-bqe": "完美 BQE",
  "tia-mia": "蒂亚米娅",
  "turf-club": "草地俱乐部",
  "twelve-mile-limit": "十二海里界限",
  "ultima-palabra": "最后一语（龙舌兰版）",
  "white-russian-gus-sip-and-dip": "白色俄罗斯（格斯酒吧版）",
  "barrel-finished-la-louisiane": "桶陈路易斯安那",
  "beuser-angus-special": "博伊泽与安格斯特调",
  spindrift: "浪花飞沫",
  "john-debarys-singapore-sling": "新加坡司令（德巴里版）",
  "monks-respite": "修士的歇息",
  "night-nurse": "夜班护士",
  "pancho-villa": "潘乔·维拉",
  thunderbird: "雷鸟",
  "trasatlantico-fizz": "跨大西洋菲士",
  "vieille-place": "老广场",
  "amalfi-frappe": "阿马尔菲冰沙",
  "beet-it": "甜菜根特调",
  "boozy-shakerato": "酒香冰摇咖啡",
  "bright-orchard-gin-and-tonic": "明亮果园金汤力",
  "comte-de-sureau": "接骨木伯爵",
  "creole-gimlet": "克里奥尔吉姆莱特",
  "honey-nut-old-fashioned": "蜂蜜坚果古典",
  "lodge-negroni": "山间小屋内格罗尼",
};

/** Cocktail id renames (slug collisions / scraped slugs). */
const COCKTAIL_RENAMES: Record<string, { id: string; name?: string }> = {
  "french-pearl-2": { id: "french-pearl" },
  "sunflower-cocktail-recipe": { id: "sunflower", name: "Sunflower" },
};
const NAME_FIXES: Record<string, string> = {
  "vieux-carre": "Vieux Carré",
  "lemon-drop-martini": "Lemon Drop Martini",
  kir: "Kir",
};
/** Semantic duplicates of core cocktails (kept in src/data/cocktails.ts). */
const REMOVED_COCKTAILS = ["martini"];

const CATEGORY_OVERRIDES: Record<string, string> = {
  "dirty-martini": "Martini 家族",
  gibson: "Martini 家族",
  vesper: "Martini 家族",
  martinez: "Martini 家族",
  tuxedo: "Martini 家族",
  "umami-martini": "Martini 家族",
  alaska: "Martini 家族",
  "black-manhattan": "Manhattan 家族",
  "red-hook": "Manhattan 家族",
  "little-italy": "Manhattan 家族",
  "remember-the-maine": "Manhattan 家族",
  toronto: "Manhattan 家族",
  "la-louisiane": "Manhattan 家族",
  "barrel-finished-la-louisiane": "Manhattan 家族",
  "vieux-carre": "Manhattan 家族",
  revolver: "Manhattan 家族",
};
const CATEGORY_RENAMES: Record<string, string> = { "Modern Classics": "现代经典" };
const TAG_RENAMES: Record<string, string> = { Tiki: "提基" };

const TEMPLATE_HISTORY = "收录自开源调酒档案";
const MAX_PLAUSIBLE_YEAR = 2024;

function main() {
  const ingredients = JSON.parse(fs.readFileSync(ING_PATH, "utf8")) as Ingredient[];
  const cocktails = JSON.parse(fs.readFileSync(CKT_PATH, "utf8")) as Cocktail[];

  // Display names of merge targets, which live in the hand-written core (src/data/ingredients.ts).
  const coreZh: Record<string, string> = {
    "angostura-bitters": "安格仕芳香苦精",
    "scotch-whisky": "苏格兰威士忌",
    "tonic-water": "汤力水",
    "aged-rum": "陈年朗姆酒",
    "heavy-cream": "淡奶油",
  };

  // --- Ingredients ---------------------------------------------------------
  const oldZh = new Map(ingredients.map((i) => [i.id, i.name_zh]));
  const deletedGroups = new Set(DELETED_GROUPS);
  const nextIngredients: Ingredient[] = [];
  for (const ing of ingredients) {
    if (INGREDIENT_MERGES[ing.id] || deletedGroups.has(ing.id)) continue;
    const patched: Ingredient = { ...ing, ...ING_PATCHES[ing.id] };
    if (patched.parent_id && (deletedGroups.has(patched.parent_id) || INGREDIENT_MERGES[patched.parent_id])) {
      patched.parent_id = INGREDIENT_MERGES[patched.parent_id] ?? null;
    }
    if (isTemplateDesc(patched.description_zh)) {
      patched.description_zh = DESC_BY_CATEGORY[patched.category](patched);
    }
    nextIngredients.push(patched);
  }

  // Display-name replacements used to fix generated step/description text.
  const nameReplacements: [string, string][] = [];
  for (const [id, before] of oldZh) {
    const after = INGREDIENT_MERGES[id]
      ? coreZh[INGREDIENT_MERGES[id]]
      : nextIngredients.find((i) => i.id === id)?.name_zh;
    if (after && before !== after) nameReplacements.push([before, after]);
  }
  nameReplacements.sort((a, b) => b[0].length - a[0].length);
  const fixText = (s: string) => {
    let out = s;
    for (const [a, b] of nameReplacements) out = out.split(a).join(b);
    return out.replace(/装饰装饰/g, "装饰");
  };

  // --- Cocktails -----------------------------------------------------------
  const nextCocktails: Cocktail[] = [];
  for (const raw of cocktails) {
    if (REMOVED_COCKTAILS.includes(raw.id)) continue;
    const c: Cocktail = structuredClone(raw);
    const rename = COCKTAIL_RENAMES[c.id];
    if (rename) {
      const oldId = c.id;
      c.id = rename.id;
      if (rename.name) c.name = rename.name;
      c.image.url = c.image.url.replace(`/${oldId}.`, `/${rename.id}.`);
      for (const r of c.recipes) {
        r.cocktail_id = c.id;
        r.id = r.id.replace(oldId, rename.id);
      }
    }
    if (NAME_FIXES[c.id]) c.name = NAME_FIXES[c.id];
    if (COCKTAIL_ZH[c.id]) c.name_zh = COCKTAIL_ZH[c.id];
    if (!c.aliases.includes(c.name)) c.aliases = [...c.aliases, c.name];
    c.category = CATEGORY_OVERRIDES[c.id] ?? CATEGORY_RENAMES[c.category] ?? c.category;
    c.tags = c.tags.map((t) => TAG_RENAMES[t] ?? t);
    if (c.base_spirit_id && INGREDIENT_MERGES[c.base_spirit_id]) {
      c.base_spirit_id = INGREDIENT_MERGES[c.base_spirit_id];
    }

    for (const r of c.recipes) {
      for (const ri of r.ingredients) {
        ri.ingredient_id = INGREDIENT_MERGES[ri.ingredient_id] ?? ri.ingredient_id;
        // Colourant only; must not block "can I make it".
        if (ri.ingredient_id === "activated-charcoal") {
          ri.is_optional = true;
          ri.note_zh = "仅用于调色，可省略";
        }
      }
      const seen = new Set<string>();
      for (const ri of r.ingredients) {
        if (seen.has(ri.ingredient_id)) throw new Error(`Recipe ${r.id} has duplicate ${ri.ingredient_id} after merge`);
        seen.add(ri.ingredient_id);
      }
      r.steps_zh = r.steps_zh.map(fixText);
      r.garnish_zh = fixText(r.garnish_zh);
    }

    c.description_zh = fixText(c.description_zh).replace(
      /融合(.+?)调制而成的\s*(.+?)酒款/,
      (_m, list: string, cat: string) => {
        const parts = list.split("与");
        const joined = parts.length > 1 ? `${parts.slice(0, -1).join("、")}与${parts.at(-1)}` : list;
        return `融合${joined}调制而成的 ${cat.trim()} 酒款`;
      }
    );
    c.history_zh = fixText(c.history_zh);
    if (c.history_zh.includes(TEMPLATE_HISTORY)) c.history_zh = buildHistory(c, raw.history_zh);

    nextCocktails.push(c);
  }

  fs.writeFileSync(ING_PATH, JSON.stringify(nextIngredients, null, 2) + "\n", "utf8");
  fs.writeFileSync(CKT_PATH, JSON.stringify(nextCocktails, null, 2) + "\n", "utf8");
  console.log(
    `[normalize] ingredients ${ingredients.length} -> ${nextIngredients.length}, cocktails ${cocktails.length} -> ${nextCocktails.length}`
  );
}

function buildHistory(c: Cocktail, rawHistory: string): string {
  const yearMatch = rawHistory.match(/起源约 (\d{4}) 年/);
  const year = yearMatch && Number(yearMatch[1]) <= MAX_PLAUSIBLE_YEAR ? yearMatch[1] : null;
  const creator = rawHistory.match(/创作者 ([^，。]+)/)?.[1] ?? null;
  const recipe = c.recipes.find((r) => r.is_default) ?? c.recipes[0];
  const isIba = c.tags.includes("IBA 官方");

  let origin: string;
  if (creator && year) origin = `由 ${creator} 于 ${year} 年前后创作`;
  else if (creator) origin = `由调酒师 ${creator} 创作`;
  else if (year) origin = `最早可追溯至 ${year} 年前后`;
  else origin = isIba ? "是国际调酒师协会（IBA）收录的官方鸡尾酒之一" : "是在国际酒吧圈流传的鸡尾酒配方";
  if ((creator || year) && isIba) origin += "，后被国际调酒师协会（IBA）收录为官方鸡尾酒";

  const flavors = c.flavor_notes.slice(0, 3).map((f) => FLAVOR_TAG_MAP[f]?.label).filter(Boolean);
  const method = recipe ? METHOD_SHORT[recipe.method] : "调制";
  const flavorText = flavors.length ? `，风味以${flavors.join("、")}为主` : "";
  return `${c.name_zh}（${c.name}）${origin}。它归属「${c.category}」，采用${method}技法完成${flavorText}。本站配方依据 IBA 与 Bar Assistant 开源调酒档案整理，并按居家吧台常用规格校对。`;
}

main();
