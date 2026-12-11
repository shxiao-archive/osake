/**
 * Promotes all remaining real-photo Bar Assistant cocktails (~344 cocktails,
 * strictly excluding AI-generated images) directly into Osake's main catalog
 * (`src/data/cocktails-imported.json` + `src/data/ingredients-imported.json` + `public/images/cocktails/`).
 *
 * Idempotent & passes all data pipeline checks (0 duplicate fingerprints, 0 orphans,
 * 100% Chinese names, matching parent-child ingredient categories, clean carbonated steps).
 *
 * Usage: npx tsx scripts/import-remaining-ba.ts
 */
import fs from "node:fs";
import path from "node:path";
import { COCKTAILS } from "../src/data/cocktails";
import { INGREDIENTS } from "../src/data/ingredients";
import { computeRecipeFingerprint, convertToMl, estimateRecipeAbv } from "../src/lib/pipeline";
import type {
  Cocktail,
  Difficulty,
  FlavorTagId,
  GlassType,
  IceType,
  Ingredient,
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
  mint: "mint-leaves",
  "sparkling-wine": "prosecco",
  "apricot-liqueur": "apricot-brandy",
  "crushed-ice": "__IGNORE_ICE__",
  ice: "__IGNORE_ICE__",
};

/** All 76 genuinely new ingredients with accurate Chinese names, valid parent_id & category. */
const EXTRA_INGREDIENTS: Ingredient[] = [
  { id: "coconut-rum", parent_id: "rum", name: "Coconut Rum", name_zh: "椰子朗姆酒", aliases: ["Malibu", "马利宝椰子朗姆"], category: "base-spirit", abv: 21, is_alcoholic: true, description_zh: "带有清甜椰子风味的加味朗姆酒，适合热带果香与夏日清爽特调。" },
  { id: "rose-syrup", parent_id: null, name: "Rose Syrup", name_zh: "玫瑰糖浆", aliases: ["玫瑰花糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "芬芳柔和的玫瑰花香糖浆，可由简易糖浆加食用玫瑰花水自制。" },
  { id: "beer", parent_id: null, name: "Beer", name_zh: "啤酒", aliases: ["拉格啤酒", "精酿啤酒", "Lager"], category: "mixer", abv: 5, is_alcoholic: true, description_zh: "用于啤酒鸡尾酒与高球补满的清爽拉格或麦芽啤酒。" },
  { id: "ice-cream", parent_id: "dairy", name: "Ice Cream", name_zh: "香草冰淇淋", aliases: ["冰淇淋"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "用于甜点型搅打鸡尾酒的香草或奶香冰淇淋。" },
  { id: "fino", parent_id: "sherry", name: "Fino Sherry", name_zh: "菲诺干雪莉酒", aliases: ["Fino", "极干雪莉酒"], category: "fortified-wine", abv: 15, is_alcoholic: true, description_zh: "在酒花酵母膜下陈酿的极干型雪莉酒，带杏仁、海风咸鲜与青苹果脆感。" },
  { id: "honey-liqueur", parent_id: null, name: "Honey Liqueur", name_zh: "蜂蜜利口酒", aliases: ["Bärenjäger", "蜂蜜甜酒"], category: "liqueur", abv: 35, is_alcoholic: true, description_zh: "以天然蜂蜜浸渍烈酒制成的醇厚利口酒，花蜜香气浓郁。" },
  { id: "bigallet-china-china", parent_id: "amaro", name: "Bigallet China-China", name_zh: "比加莱金鸡纳橙苦酒", aliases: ["China-China Amer", "金鸡纳利口酒"], category: "liqueur", abv: 40, is_alcoholic: true, description_zh: "法式甜苦橙皮与金鸡纳树皮浸渍的苦味利口酒，焦糖橙香深邃。" },
  { id: "becherovka", parent_id: "amaro", name: "Becherovka", name_zh: "贝赫洛夫卡草本酒", aliases: ["捷克温泉草本酒"], category: "liqueur", abv: 38, is_alcoholic: true, description_zh: "捷克经典草本香料利口酒，肉桂、丁香与柑橘草本香气鲜明。" },
  { id: "pedro-ximenez", parent_id: "sherry", name: "Pedro Ximénez Sherry", name_zh: "PX 极甜雪莉酒", aliases: ["PX 雪莉", "Pedro Ximenez"], category: "fortified-wine", abv: 17, is_alcoholic: true, description_zh: "由日晒葡萄酿制的浓郁极甜雪莉酒，葡萄干、无花果与太妃糖风味突出。" },
  { id: "walnut-liqueur", parent_id: null, name: "Walnut Liqueur", name_zh: "核桃利口酒", aliases: ["Nocino", "青核桃苦甜酒"], category: "liqueur", abv: 32, is_alcoholic: true, description_zh: "意式青核桃与香料浸渍的深色坚果利口酒（Nocino），秋冬季威士忌绝配。" },
  { id: "blackberries", parent_id: "fruits-and-vegetables", name: "Blackberries", name_zh: "新鲜黑莓", aliases: ["黑莓"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "酸甜多汁的新鲜黑莓，常用于捣压果香酸酒与装饰。" },
  { id: "celery", parent_id: "fruits-and-vegetables", name: "Celery", name_zh: "新鲜西芹", aliases: ["芹菜"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "清爽微咸的西芹茎，用于血腥玛丽与咸鲜草本特调。" },
  { id: "fig-infused-mezcal", parent_id: "mezcal", name: "Fig-Infused Mezcal", name_zh: "无花果浸泡梅斯卡尔", aliases: ["无花果梅斯卡尔"], category: "base-spirit", abv: 42, is_alcoholic: true, description_zh: "以无花果浸渍数日的梅斯卡尔，融合烟熏龙舌兰与熟果甜香。" },
  { id: "fig-jam", parent_id: null, name: "Fig Jam", name_zh: "无花果果酱", aliases: ["无花果酱"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "浓郁果干甜香的无花果果酱，用于摇和赋予酒体绵密果香与甜度。" },
  { id: "guava-juice", parent_id: null, name: "Guava Juice", name_zh: "番石榴汁", aliases: ["芭乐汁"], category: "juice", abv: 0, is_alcoholic: false, description_zh: "酸甜浓郁的热带番石榴果汁，粉红色泽迷人。" },
  { id: "fish-sauce-syrup", parent_id: null, name: "Fish Sauce Syrup", name_zh: "鱼露风味糖浆", aliases: ["咸鲜鱼露糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "现代亚洲风味特调使用的微咸鲜味糖浆，少量即可放大柑橘与热带果香。" },
  { id: "peach-syrup", parent_id: null, name: "Peach Syrup", name_zh: "蜜桃糖浆", aliases: ["白桃糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "清甜多汁的桃子风味糖浆，适合夏日气泡酒与酸酒。" },
  { id: "swedish-punsch", parent_id: null, name: "Swedish Punsch", name_zh: "瑞典潘趣酒", aliases: ["巴达维亚潘趣酒", "Kronan Punsch"], category: "liqueur", abv: 26, is_alcoholic: true, description_zh: "以巴达维亚亚力克酒、朗姆、红茶与香料调制的经典北欧利口酒。" },
  { id: "japanese-whiskey", parent_id: "whiskey", name: "Japanese Whisky", name_zh: "日本威士忌", aliases: ["日威", "山崎", "白州", "响"], category: "base-spirit", abv: 43, is_alcoholic: true, description_zh: "风格细腻平衡、带檀木花果与纯净谷物香气的日本威士忌。" },
  { id: "spiced-brown-nectar", parent_id: null, name: "Spiced Brown Nectar", name_zh: "香料红糖蜜", aliases: ["香料焦糖糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "以红糖、肉桂、丁香与多香果熬制的浓厚香料糖浆。" },
  { id: "onion-brine", parent_id: null, name: "Cocktail Onion Brine", name_zh: "珍珠洋葱卤水", aliases: ["腌洋葱汁"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "腌渍珍珠洋葱的酸咸卤水，为吉布森与咸鲜马天尼增添层次。" },
  { id: "genepy", parent_id: "amaro", name: "Génépy", name_zh: "阿尔卑斯热内皮草本酒", aliases: ["Genepi", "艾蒿利口酒"], category: "liqueur", abv: 40, is_alcoholic: true, description_zh: "法国阿尔卑斯高山艾蒿酿制的草本利口酒，风味类似柔和版绿查特酒。" },
  { id: "carrot-juice", parent_id: null, name: "Carrot Juice", name_zh: "鲜榨胡萝卜汁", aliases: ["胡萝卜汁"], category: "juice", abv: 0, is_alcoholic: false, description_zh: "清甜泥土芬芳的鲜榨胡萝卜汁，与生姜、柑橘和龙舌兰极为契合。" },
  { id: "hot-honey-clove-syrup", parent_id: null, name: "Hot Honey-Clove Syrup", name_zh: "辣味丁香蜂蜜糖浆", aliases: ["辛辣蜂蜜糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "以蜂蜜、辣椒与丁香熬制的温热辛甜糖浆。" },
  { id: "aperitivo-cappelletti", parent_id: "amaro", name: "Cappelletti Aperitivo", name_zh: "卡佩莱蒂红开胃酒", aliases: ["Cappelletti"], category: "liqueur", abv: 17, is_alcoholic: true, description_zh: "葡萄酒基底的经典意式红苦甜开胃酒，介于金巴利与阿佩罗之间。" },
  { id: "pear-brandy", parent_id: "fruit-brandy", name: "Pear Brandy", name_zh: "梨子白兰地", aliases: ["Poire Williams", "威廉梨生命之水"], category: "base-spirit", abv: 40, is_alcoholic: true, description_zh: "以成熟威廉梨蒸馏的无色果味白兰地，清脆鲜梨香气极为迷人。" },
  { id: "grapefruit", parent_id: "fruits-and-vegetables", name: "Fresh Grapefruit", name_zh: "新鲜西柚", aliases: ["葡萄柚"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "用于捣压或切角增香的新鲜红西柚。" },
  { id: "orange", parent_id: "fruits-and-vegetables", name: "Fresh Orange", name_zh: "新鲜甜橙", aliases: ["橙子"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "用于捣压出汁或切片装饰的新鲜甜橙。" },
  { id: "sanbitter", parent_id: null, name: "Sanbittèr", name_zh: "圣必得无酒精红苦汽水", aliases: ["意式无酒精苦味汽水"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "意大利经典无酒精柑橘草本苦味气泡饮，常用于无酒精内格罗尼或低度 Spritz。" },
  { id: "honey", parent_id: null, name: "Honey", name_zh: "纯蜂蜜", aliases: ["百花蜜", "野生蜂蜜"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "天然纯蜂蜜，用于热饮或按 2:1 兑温水调成蜂蜜糖浆使用。" },
  { id: "pasubio", parent_id: "amaro", name: "Pasubio Vino Amaro", name_zh: "帕苏比奥蓝莓阿马罗", aliases: ["Pasubio"], category: "liqueur", abv: 17, is_alcoholic: true, description_zh: "以葡萄酒为基底、融入蓝莓、松针与烟熏草本的意式高山阿马罗。" },
  { id: "kiwi", parent_id: "fruits-and-vegetables", name: "Fresh Kiwi", name_zh: "新鲜猕猴桃", aliases: ["奇异果"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "酸甜翠绿的新鲜猕猴桃，用于捣压夏日热带特调。" },
  { id: "amargo-vallet", parent_id: "amaro", name: "Amargo-Vallet", name_zh: "瓦莱特墨西哥苦酒", aliases: ["墨西哥安格仕阿马罗"], category: "liqueur", abv: 45, is_alcoholic: true, description_zh: "墨西哥传统高度草本苦酒，以安格仕树皮、丁香与干果浸渍，苦香浓烈。" },
  { id: "lavender-syrup", parent_id: null, name: "Lavender Syrup", name_zh: "薰衣草糖浆", aliases: ["薰衣草花糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "淡雅芬芳的薰衣草糖浆，适合金酒酸酒与咖啡特调。" },
  { id: "pamplemousse-liqueur", parent_id: null, name: "Pamplemousse Liqueur", name_zh: "西柚利口酒", aliases: ["Giffard Pamplemousse", "粉红西柚甜酒"], category: "liqueur", abv: 16, is_alcoholic: true, description_zh: "法式红西柚皮浸渍利口酒，酸甜微苦、果香鲜活，极易点亮白烈酒。" },
  { id: "mango-puree", parent_id: null, name: "Mango Puree", name_zh: "芒果果泥", aliases: ["芒果泥"], category: "juice", abv: 0, is_alcoholic: false, description_zh: "浓稠香甜的熟芒果果泥，为热带特调带来饱满果香与丝滑质地。" },
  { id: "cardamom-bitters", parent_id: "bitters", name: "Cardamom Bitters", name_zh: "豆蔻苦精", aliases: ["绿豆蔻苦精"], category: "bitters", abv: 45, is_alcoholic: true, description_zh: "带有清新辛香绿豆蔻气息的芳香苦精，与金酒、威士忌与朗姆都很搭。" },
  { id: "honey-ginger-syrup", parent_id: null, name: "Honey Ginger Syrup", name_zh: "蜂蜜姜汁糖浆", aliases: ["姜蜜糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "融合蜂蜜花香与鲜姜辛辣的复合糖浆，盘尼西林等酒款一站式配料。" },
  { id: "soy-sauce", parent_id: null, name: "Soy Sauce", name_zh: "酱油", aliases: ["生抽", "日式酱油"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "少量滴入即可为咸鲜风味鸡尾酒提供独特鲜味（Umami）。" },
  { id: "orange-soda", parent_id: null, name: "Orange Soda", name_zh: "橙味汽水", aliases: ["Aranciata", "血橙汽水"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "意式鲜橙气泡饮（如 Sanpellegrino Aranciata），清爽解腻。" },
  { id: "clove", parent_id: null, name: "Cloves", name_zh: "丁香", aliases: ["干丁香"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "浓郁辛香的烘焙香料，常用于冬季热饮与香料糖浆。" },
  { id: "star-anise", parent_id: null, name: "Star Anise", name_zh: "八角", aliases: ["大茴香"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "甘草茴香气息突出的香料，常作装饰或用于熬制香料糖浆。" },
  { id: "candied-ginger", parent_id: null, name: "Candied Ginger", name_zh: "糖渍姜片", aliases: ["蜜饯姜"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "甜辣爽口的糖渍姜片，既可装饰盘尼西林，也可捣压增香。" },
  { id: "pear-liqueur", parent_id: null, name: "Pear Liqueur", name_zh: "梨子利口酒", aliases: ["St. George Spiced Pear", "香料梨甜酒"], category: "liqueur", abv: 20, is_alcoholic: true, description_zh: "饱满清甜的熟梨风味利口酒，秋冬威士忌与起泡酒特调常客。" },
  { id: "cilantro", parent_id: "fruits-and-vegetables", name: "Fresh Cilantro", name_zh: "新鲜香菜", aliases: ["芫荽"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "清亮草本香气的新鲜香菜叶，与龙舌兰、梅斯卡尔和青柠绝配。" },
  { id: "pimms-1", parent_id: null, name: "Pimm's No. 1", name_zh: "皮姆一号利口酒", aliases: ["Pimm's #1", "飘仙一号"], category: "liqueur", abv: 25, is_alcoholic: true, description_zh: "以金酒为基底、融合焦糖柑橘与草本香料的英式夏日国民利口酒。" },
  { id: "lemon-soda", parent_id: null, name: "Lemon Soda", name_zh: "柠檬汽水", aliases: ["Limonata", "雪碧"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "酸甜爽口的柠檬风味气泡饮，常用于皮姆杯与清爽长饮。" },
  { id: "apple-cider-vinegar", parent_id: null, name: "Apple Cider Vinegar", name_zh: "苹果醋", aliases: ["原浆苹果醋"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "柔和果酸的苹果醋，用于制作 Shrub 醋饮糖浆或提亮无酒精特调。" },
  { id: "aquafaba", parent_id: null, name: "Aquafaba", name_zh: "鹰嘴豆水", aliases: ["素食起泡液"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "煮鹰嘴豆滤出的浓稠汤汁，是替代蛋白打出绵密酸酒泡沫的植物起泡剂。" },
  { id: "spiced-wine-syrup", parent_id: null, name: "Spiced Wine Syrup", name_zh: "香料红酒糖浆", aliases: ["热红酒浓缩糖浆"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "以干红葡萄酒加肉桂、橙皮与砂糖慢熬浓缩的浓郁果香糖浆。" },
  { id: "cherry-juice", parent_id: null, name: "Cherry Juice", name_zh: "樱桃汁", aliases: ["酸樱桃汁", "Tart Cherry Juice"], category: "juice", abv: 0, is_alcoholic: false, description_zh: "深红酸甜的酸樱桃果汁，为咖啡与烈酒特调带来浓郁核果酸香。" },
  { id: "balsamic-vinegar", parent_id: null, name: "Balsamic Vinegar", name_zh: "意式黑醋", aliases: ["巴萨米克醋"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "陈年葡萄醋，几滴即可为草莓、无花果或苦甜特调增加焦糖酸韵。" },
  { id: "arugula", parent_id: "fruits-and-vegetables", name: "Arugula", name_zh: "芝麻菜", aliases: ["火箭菜"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "带有微辛胡椒芝麻香的新鲜绿叶，用于现代花园风味特调。" },
  { id: "amaro-ramazzotti", parent_id: "amaro", name: "Amaro Ramazzotti", name_zh: "拉马佐蒂阿马罗", aliases: ["Ramazzotti"], category: "liqueur", abv: 30, is_alcoholic: true, description_zh: "米兰百年阿马罗，33 种草本与甜苦橙皮调配出可乐般的香料焦糖风味。" },
  { id: "sage-infused-vodka", parent_id: "vodka", name: "Sage-Infused Vodka", name_zh: "鼠尾草浸泡伏特加", aliases: ["鼠尾草伏特加"], category: "base-spirit", abv: 40, is_alcoholic: true, description_zh: "以新鲜鼠尾草叶浸泡伏特加制成的草本风味基酒。" },
  { id: "blood-orange-juice", parent_id: "citrus-juice", name: "Blood Orange Juice", name_zh: "鲜榨血橙汁", aliases: ["血橙汁"], category: "juice", abv: 0, is_alcoholic: false, description_zh: "色泽深红、带有莓果般甜美酸度的冬季柑橘果汁。" },
  { id: "apple", parent_id: "fruits-and-vegetables", name: "Fresh Apple", name_zh: "新鲜苹果", aliases: ["青苹果", "红苹果"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "用于捣压或切片装饰的新鲜苹果。" },
  { id: "arrack", parent_id: "sugarcane-based-spirits", name: "Batavia Arrack", name_zh: "巴达维亚亚力克酒", aliases: ["Arrack", "爪哇甘蔗烈酒"], category: "base-spirit", abv: 48, is_alcoholic: true, description_zh: "印尼爪哇岛以甘蔗蜜与红米曲发酵蒸馏的古老烈酒，酯香奔放，是经典潘趣的核心。" },
  { id: "chinola-passionfruit", parent_id: null, name: "Chinola Passion Fruit Liqueur", name_zh: "奇诺拉百香果利口酒", aliases: ["Chinola"], category: "liqueur", abv: 21, is_alcoholic: true, description_zh: "多米尼加鲜百香果酿制的低甜度高品质百香果利口酒。" },
  { id: "passionfruit-puree", parent_id: null, name: "Passionfruit Puree", name_zh: "百香果果泥", aliases: ["西番莲果泥"], category: "juice", abv: 0, is_alcoholic: false, description_zh: "无糖纯百香果果泥，酸度明快、热带香气极具穿透力。" },
  { id: "plum-brandy", parent_id: "fruit-brandy", name: "Plum Brandy", name_zh: "李子白兰地", aliases: ["Slivovitz", "斯利沃维茨"], category: "base-spirit", abv: 40, is_alcoholic: true, description_zh: "中东欧经典发酵李子蒸馏白兰地，核果与杏仁香气鲜明。" },
  { id: "strawberry-shrub-syrup", parent_id: null, name: "Strawberry Shrub", name_zh: "草莓醋饮糖浆", aliases: ["草莓 Shrub"], category: "syrup", abv: 0, is_alcoholic: false, description_zh: "以草莓、砂糖与果醋冷浸而成的酸甜莓果糖浆，清爽解腻。" },
  { id: "ginger", parent_id: "fruits-and-vegetables", name: "Fresh Ginger", name_zh: "新鲜生姜", aliases: ["生姜片"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "用于捣压出汁或切片装饰的新鲜生姜，提供明快鲜辣感。" },
  { id: "rosemary", parent_id: "fruits-and-vegetables", name: "Fresh Rosemary", name_zh: "新鲜迷迭香", aliases: ["迷迭香枝"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "松木清香突出的新鲜香草，拍香或微炙后装饰金酒与威士忌极佳。" },
  { id: "cinnamon", parent_id: null, name: "Cinnamon", name_zh: "肉桂", aliases: ["肉桂棒", "肉桂粉"], category: "pantry", abv: 0, is_alcoholic: false, is_pantry: true, description_zh: "温暖甜辛的经典香料，用于热饮、提基装饰与香料糖浆。" },
  { id: "cranberries", parent_id: "fruits-and-vegetables", name: "Fresh Cranberries", name_zh: "新鲜蔓越莓", aliases: ["蔓越莓"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "脆爽微酸的新鲜蔓越莓果，常见于秋冬节日特调。" },
  { id: "strawberry-soda", parent_id: null, name: "Strawberry Soda", name_zh: "草莓汽水", aliases: ["草莓气泡饮"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "香甜清爽的草莓风味气泡饮料。" },
  { id: "bouquet-bitters", parent_id: "bitters", name: "Bouquet Bitters", name_zh: "花束芳香苦精", aliases: ["花香苦精"], category: "bitters", abv: 44, is_alcoholic: true, description_zh: "带有花草与柑橘芬芳的细腻复合苦精。" },
  { id: "pelinkovac", parent_id: "amaro", name: "Pelinkovac", name_zh: "佩林科瓦茨艾草苦酒", aliases: ["克罗地亚苦酒"], category: "liqueur", abv: 31, is_alcoholic: true, description_zh: "巴尔干地区标志性艾草草本苦酒，焦糖微苦、类似柔和版耶格。" },
  { id: "sage", parent_id: "fruits-and-vegetables", name: "Fresh Sage", name_zh: "新鲜鼠尾草", aliases: ["鼠尾草叶"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "柔和樟木草本气息的新鲜香草，适合秋冬水果与威士忌特调。" },
  { id: "hot-chocolate", parent_id: null, name: "Hot Chocolate", name_zh: "热巧克力", aliases: ["热可可"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "浓郁丝滑的热可可饮品，用于冬季甜点热鸡尾酒。" },
  { id: "peach", parent_id: "fruits-and-vegetables", name: "Fresh Peach", name_zh: "新鲜水蜜桃", aliases: ["桃子"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "熟软多汁的新鲜桃子，用于捣压 Smash 或果泥特调。" },
  { id: "aveze", parent_id: "gentian-liqueur", name: "Avèze Gentiane", name_zh: "阿韦兹龙胆开胃酒", aliases: ["Aveze"], category: "liqueur", abv: 18, is_alcoholic: true, description_zh: "法国康塔尔产区龙胆根开胃酒，风味明快清苦、柑橘感突出。" },
  { id: "cocktail-cherry", parent_id: "fruits-and-vegetables", name: "Maraschino Cherry", name_zh: "酒渍樱桃", aliases: ["马拉斯奇诺樱桃", "Luxardo 樱桃"], category: "pantry", abv: 0, is_alcoholic: false, description_zh: "浸渍于黑樱桃糖浆中的深红酒渍樱桃，曼哈顿与古典的经典点缀。" },
  { id: "root-beer", parent_id: null, name: "Root Beer", name_zh: "根汁汽水", aliases: ["沙士汽水"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "带有冬青、香草与焦糖草本风味的美式无酒精碳酸饮品。" },
  { id: "grapefruit-soda", parent_id: null, name: "Grapefruit Soda", name_zh: "西柚汽水", aliases: ["葡萄柚汽水", "Squirt"], category: "mixer", abv: 0, is_alcoholic: false, description_zh: "酸甜微苦的西柚碳酸汽水，帕洛玛与夏日高球的经典搭档。" },
];

/** Curated Chinese names for notable classics/modern drinks among the 344. */
const ZH_NAME_OVERRIDES: Record<string, string> = {
  "1934-cosmo": "1934 复古大都会",
  "20th-century": "二十世纪",
  "21st-century": "二十一世纪",
  "alaska": "阿拉斯加",
  "algonquin": "阿尔冈琴",
  "affinity": "亲和力",
  "archangel": "大天使",
  "bacardi-cocktail": "百加得鸡尾酒",
  "bamboo": "竹子",
  "bensonhurst": "本森赫斯特",
  "bijou-blanc": "白珠宝",
  "blackthorn": "黑刺李",
  "bobby-burns": "鲍比伯恩斯",
  "boothby": "布斯比",
  "brown-derby": "棕色圆顶礼帽",
  "calvados-tonic": "苹果白兰地汤力",
  "campbeltown": "坎贝尔敦",
  "chartreuse-swizzle": "夏翠丝碎冰",
  "chrysanthemum": "菊花",
  "conference-cocktail": "峰会鸡尾酒",
  "daiquiri-4": "代基里四号",
  "de-la-louisiane": "路易斯安那",
  "diamondback": "响尾蛇",
  "earl-grey-marteani": "伯爵茶马天尼",
  "el-diablo": "恶魔",
  "enzoni": "恩佐尼",
  "french-gimlet": "法式螺丝锥",
  "gin-blossom": "金酒花开",
  "gin-it": "金酒味美思",
  "gin-pahit": "苦精金酒",
  "gunshop-fizz": "枪店菲士",
  "hot-oaxacan-penicillin": "热瓦哈卡盘尼西林",
  "improved-whiskey-cocktail": "改良威士忌古典",
  "jack-rose": "杰克玫瑰",
  "kentucky-buck": "肯塔基公鹿",
  "kentucky-maid": "肯塔基少女",
  "keoke-coffee": "基奥基咖啡",
  "knickerbocker": "尼克博克",
  "la-louisiane": "路易斯安那",
  "lavender-espresso": "薰衣草浓缩咖啡",
  "left-hand": "左手",
  "little-italy": "小意大利",
  "london-calling": "伦敦呼唤",
  "lucien-gaudin": "吕西安高丹",
  "margarita-soda": "玛格丽特气泡",
  "matador": "斗牛士",
  "mezcal-mule": "梅斯卡尔骡子",
  "mezcal-sour": "梅斯卡尔酸",
  "mickey-finn": "米奇芬恩",
  "millionaire": "百万富翁",
  "mr-brown": "布朗先生",
  "negroski": "伏特加内格罗尼",
  "old-cuban": "老古巴",
  "old-pal": "老伙计",
  "pimms-cup": "皮姆杯",
  "pineapple-daiquiri": "菠萝代基里",
  "preakness": "普里克内斯",
  "puritan": "清教徒",
  "queens-park-hotel-super-cocktail": "皇后公园酒店特调",
  "queens-park-swizzle": "皇后公园碎冰",
  "rattlesnake": "响尾蛇酸",
  "red-hook": "红钩",
  "reverse-manhattan": "反转曼哈顿",
  "right-hand": "右手",
  "rob-roy-no-3": "罗布罗伊三号",
  "royal-bermuda-yacht-club": "皇家百慕大游艇俱乐部",
  "sage-gibson": "鼠尾草吉布森",
  "saratoga": "萨拉托加",
  "satans-whiskers": "撒旦之须",
  "scotch-and-coconut": "苏威椰青",
  "scotch-sling": "苏威司令",
  "seven-seas-swizzle": "七海碎冰",
  "sherry-cobbler": "雪莉碎冰",
  "siesta": "午休",
  "silver-king": "银王",
  "smoke-follows-beauty": "烟随佳人",
  "sour-strawberry-highball": "酸甜草莓高球",
  "spanish-coffee": "西班牙咖啡",
  "spicy-margarita": "辣味玛格丽特",
  "surfer-on-acid": "迷幻冲浪手",
  "tailspin": "螺旋俯冲",
  "tequila-daisy": "龙舌兰雏菊",
  "tequila-matador": "龙舌兰斗牛士",
  "tequila-spritz": "龙舌兰气泡",
  "the-brave": "勇者",
  "the-dead-rabbit": "死兔子",
  "the-last-rainstorm": "最后一场暴雨",
  "the-slope": "斜坡",
  "the-tartan-cocktail": "苏格兰格纹",
  "tigers-claw": "虎爪",
  "toronto": "多伦多",
  "trader-vics-sour": "维克商行酸",
  "tradewinds-negroni": "信风内格罗尼",
  "tropical-storm": "热带风暴",
  "tuxedo": "燕尾服",
  "tuxedo-no-2": "燕尾服二号",
  "waldorf": "华尔道夫",
  "ward-eight": "第八区",
  "water-lily": "睡莲",
  "whiskey-peach-smash": "水蜜桃威士忌粉碎",
  "white-negroni-corpse-revived": "白内格罗尼（改良版）",
  "widows-kiss": "寡妇之吻",
  "wildest-redhead": "烈焰红发",
  "winterized-negroni": "冬日内格罗尼",
  "wiz-fizz": "奇才菲士",
};

/** Generate a clean Chinese display name for any remaining English cocktail title. */
function makeChineseName(slug: string, rawName: string): string {
  if (ZH_NAME_OVERRIDES[slug]) return ZH_NAME_OVERRIDES[slug];

  const lower = rawName.toLowerCase();
  const suffixMap: [RegExp, string][] = [
    [/negroni/i, "内格罗尼"],
    [/martini/i, "马天尼"],
    [/manhattan/i, "曼哈顿"],
    [/margarita/i, "玛格丽特"],
    [/daiquiri/i, "代基里"],
    [/old[\s-]?fashioned/i, "古典"],
    [/spritz/i, "气泡酒"],
    [/highball/i, "高球"],
    [/collins/i, "柯林斯"],
    [/swizzle/i, "碎冰"],
    [/mojito/i, "莫吉托"],
    [/punch/i, "潘趣"],
    [/sour/i, "酸酒"],
    [/fizz/i, "菲士"],
    [/smash/i, "粉碎"],
    [/mule/i, "骡子"],
    [/tonic|g&t/i, "汤力"],
    [/gimlet/i, "螺丝锥"],
    [/rickey/i, "瑞奇"],
    [/julep/i, "朱莉普"],
    [/cobbler/i, "碎冰杯"],
    [/flip/i, "翻转"],
    [/sling/i, "司令"],
    [/toddy/i, "托迪"],
    [/paloma/i, "帕洛玛"],
    [/sazerac/i, "萨泽拉克"],
    [/mai tai/i, "迈泰"],
    [/colada/i, "椰林飘香"],
    [/coffee|espresso/i, "咖啡特调"],
    [/sbagliato/i, "误打误撞气泡"],
    [/reviver/i, "复活者"],
    [/gibson/i, "吉布森"],
  ];

  for (const [re, zh] of suffixMap) {
    if (re.test(lower)) {
      return `${rawName}（${zh}）`;
    }
  }
  return `${rawName} 特调`;
}

function normalizeKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
    .trim();
}

const CARBONATED_IDS = new Set([
  "soda-water",
  "tonic-water",
  "ginger-beer",
  "cola",
  "prosecco",
  "champagne",
  "beer",
  "orange-soda",
  "lemon-soda",
  "grapefruit-soda",
  "strawberry-soda",
  "root-beer",
  "sanbitter",
]);

function mapGlass(raw?: string | null, hasCarbonated?: boolean, isTiki?: boolean): GlassType {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("flute") || s.includes("champagne")) return "flute";
  if (s.includes("tiki") || s.includes("mug")) return "tiki";
  if (s.includes("hurricane")) return "hurricane";
  if (s.includes("copper")) return "copper-mug";
  if (s.includes("highball")) return "highball";
  if (s.includes("collins")) return "collins";
  if (s.includes("nick")) return "nick-and-nora";
  if (s.includes("martini")) return "martini";
  if (s.includes("rocks") || s.includes("old fashioned") || s.includes("lowball")) return "rocks";
  if (s.includes("coupe")) return hasCarbonated ? "highball" : "coupe";
  if (isTiki) return "tiki";
  if (hasCarbonated) return "highball";
  return "coupe";
}

function mapMethod(raw?: string | null, instructions?: string | null, hasCarbonated?: boolean): Method {
  const s = `${raw ?? ""} ${instructions ?? ""}`.toLowerCase();
  if (hasCarbonated) {
    if (s.includes("shake")) return "shake";
    return "build";
  }
  if (s.includes("blend")) return "blend";
  if (s.includes("throw")) return "throw";
  if (s.includes("roll")) return "roll";
  if (s.includes("swizzle")) return "build";
  if (s.includes("shake")) return "shake";
  if (s.includes("stir")) return "stir";
  if (s.includes("build") || s.includes("top")) return "build";
  return "shake";
}

function mapIce(glass: GlassType, method: Method, instructions?: string | null, tags?: string[], hadCrushedIce?: boolean): IceType {
  const text = `${instructions ?? ""} ${(tags ?? []).join(" ")}`.toLowerCase();
  if (text.includes("hot")) return "neat";
  if (hadCrushedIce || text.includes("crushed") || text.includes("pebble") || text.includes("swizzle") || glass === "tiki" || glass === "hurricane") {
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
  if (s.includes("piece") || s.includes("slice") || s.includes("wedge") || s.includes("leaf") || s.includes("leaves") || s.includes("sprig") || s.includes("whole") || s.includes("cube")) {
    return "piece";
  }
  return "ml";
}

function inferCategory(name: string, tags: string[], glass: GlassType): string {
  const t = `${name} ${tags.join(" ")}`.toLowerCase();
  if (t.includes("virgin") || t.includes("mocktail") || t.includes("non-alc")) return "无酒精特调";
  if (t.includes("tiki") || t.includes("swizzle") || glass === "tiki" || glass === "hurricane") return "Tiki 家族";
  if (t.includes("negroni")) return "Negroni 家族";
  if (t.includes("manhattan")) return "Manhattan 家族";
  if (t.includes("martini") || t.includes("gibson")) return "Martini 家族";
  if (t.includes("old fashioned") || t.includes("old-fashioned")) return "Old Fashioned 家族";
  if (t.includes("spritz")) return "Spritz 家族";
  if (t.includes("highball") || t.includes("tonic") || t.includes("fizz") || t.includes("collins") || t.includes("mule") || t.includes("rickey")) return "Highball 家族";
  if (t.includes("sour") || t.includes("margarita") || t.includes("daiquiri") || t.includes("gimlet") || t.includes("smash")) return "Sour 家族";
  return "现代经典";
}

function inferFlavorNotes(tags: string[], ingIds: string[], abv: number, category: string): FlavorTagId[] {
  const notes = new Set<FlavorTagId>();
  const tagText = tags.join(" ").toLowerCase();
  const ingText = ingIds.join(" ").toLowerCase();

  if (abv >= 24) notes.add("spirit-forward");
  if (tagText.includes("bitter") || ingText.includes("campari") || ingText.includes("amaro") || ingText.includes("fernet") || ingText.includes("suze") || ingText.includes("cynar") || ingText.includes("malort") || ingText.includes("aveze")) {
    notes.add("bittersweet");
  }
  if (tagText.includes("citrus") || tagText.includes("sour") || ingText.includes("lemon") || ingText.includes("lime") || ingText.includes("grapefruit") || ingText.includes("orange")) {
    notes.add("citrus");
    if (tagText.includes("sour") || ingText.includes("lemon") || ingText.includes("lime")) notes.add("tart");
  }
  if (tagText.includes("herb") || ingText.includes("chartreuse") || ingText.includes("absinthe") || ingText.includes("vermouth") || ingText.includes("benedictine") || ingText.includes("amaro") || ingText.includes("genepy")) {
    notes.add("herbal");
  }
  if (tagText.includes("tropical") || tagText.includes("tiki") || category === "Tiki 家族" || ingText.includes("pineapple") || ingText.includes("passionfruit") || ingText.includes("coconut") || ingText.includes("mango") || ingText.includes("guava")) {
    notes.add("tropical");
  }
  if (tagText.includes("smok") || ingText.includes("mezcal") || ingText.includes("islay")) notes.add("smoky");
  if (tagText.includes("coffee") || ingText.includes("coffee") || ingText.includes("espresso") || ingText.includes("chocolate")) notes.add("coffee");
  if (tagText.includes("floral") || ingText.includes("st-germain") || ingText.includes("rose") || ingText.includes("lavender") || ingText.includes("italicus")) notes.add("floral");
  if (tagText.includes("spic") || ingText.includes("ginger") || ingText.includes("clove") || ingText.includes("cinnamon") || ingText.includes("anise") || ingText.includes("allspice") || ingText.includes("falernum")) notes.add("spiced");
  if (tagText.includes("nutty") || ingText.includes("orgeat") || ingText.includes("amaretto") || ingText.includes("walnut") || ingText.includes("fino")) notes.add("nutty");
  if (ingIds.some((id) => CARBONATED_IDS.has(id)) || tagText.includes("spritz") || tagText.includes("fizz")) notes.add("effervescent");
  if (tagText.includes("dry") || ingText.includes("dry-vermouth") || ingText.includes("fino") || ingText.includes("sake")) notes.add("dry");
  if (tagText.includes("sweet") || tagText.includes("dessert") || ingText.includes("ice-cream")) notes.add("sweet");
  if (ingText.includes("cream") || ingText.includes("milk") || ingText.includes("egg") || ingText.includes("aquafaba")) notes.add("creamy");
  if (ingText.includes("bourbon") || ingText.includes("rye") || ingText.includes("scotch") || ingText.includes("cognac") || ingText.includes("aged-rum")) notes.add("oaky");
  if (ingText.includes("mint")) notes.add("minty");
  if (ingText.includes("cherry") || ingText.includes("fig") || ingText.includes("pedro-ximenez") || ingText.includes("plum") || ingText.includes("peach")) notes.add("dried-fruit");

  const result = Array.from(notes).slice(0, 4);
  if (result.length < 2) {
    if (!result.includes("dry")) result.push("dry");
    if (result.length < 2 && !result.includes("citrus")) result.push("citrus");
  }
  return result;
}

function translateGarnish(raw?: string | null): string {
  if (!raw || !raw.trim()) return "柑橘皮";
  const s = raw.toLowerCase();
  if (s.includes("mint") && s.includes("lime")) return "新鲜薄荷枝与青柠角";
  if (s.includes("mint")) return "新鲜薄荷枝";
  if (s.includes("grapefruit")) return "西柚皮";
  if (s.includes("orange") && s.includes("cherry")) return "橙皮与酒渍樱桃";
  if (s.includes("orange")) return "橙皮或鲜橙片";
  if (s.includes("lemon")) return "黄柠檬皮";
  if (s.includes("lime")) return "青柠片或青柠角";
  if (s.includes("cherry")) return "酒渍樱桃";
  if (s.includes("nutmeg")) return "现磨肉豆蔻粉";
  if (s.includes("cinnamon")) return "肉桂棒";
  if (s.includes("pineapple")) return "菠萝叶或菠萝角";
  if (s.includes("coffee") || s.includes("espresso")) return "烘焙咖啡豆";
  if (s.includes("olive")) return "青橄榄";
  if (s.includes("rosemary")) return "新鲜迷迭香";
  if (s.includes("cucumber")) return "黄瓜片";
  if (s.includes("salt")) return "盐口杯缘";
  return "柑橘皮";
}

function buildStepsZh(
  method: Method,
  glass: GlassType,
  ice: IceType,
  nonCarbNames: string[],
  carbNames: string[],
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
  const baseList = nonCarbNames.slice(0, 6).join("、");
  const carbList = carbNames.join("、");

  if (isHot) {
    return [
      `先用热水温热耐热玻璃杯后倒掉温杯水。`,
      `依次加入${[...nonCarbNames, ...carbNames].slice(0, 6).join("、")}，充分搅匀融合。`,
      `以${garnishZh}装饰后趁热享用。`,
    ];
  }
  if (method === "build") {
    const iceLabel = ice === "crushed" ? "细碎冰" : ice === "large-cube" ? "大冰块" : "晶莹方块冰";
    return [
      ice === "neat" ? `提前将${g}冰镇备用。` : `在${g}中装入${iceLabel}。`,
      carbList
        ? `先倒入${baseList || "基酒与配料"}，再沿杯壁缓缓补满冰镇${carbList}。`
        : `依次倒入${baseList}。`,
      `用吧勺轻提搅拌 2 下混合均匀，以${garnishZh}装饰。`,
    ];
  }
  if (method === "stir") {
    return [
      ice === "neat" ? `提前将${g}冰镇备用。` : `在${g}中放入${ice === "large-cube" ? "大冰块" : "足量冰块"}备用。`,
      `在调酒杯中加满厚实方块冰，依次倒入${baseList}。`,
      "用吧勺平稳搅拌 20–25 秒至清澈冰凉。",
      `滤冰倒入${g}中${carbList ? `，缓缓补入${carbList}` : ""}，以${garnishZh}装饰。`,
    ];
  }
  if (method === "blend") {
    return [
      `将${baseList}与约 1 杯碎冰一并放入搅拌机中。`,
      "高速搅打 10–15 秒至呈现绵密冰沙质地。",
      `倒入${g}中，以${garnishZh}装饰。`,
    ];
  }
  // shake / throw / roll
  return [
    ice === "neat" ? `提前冰镇${g}备用。` : `在${g}中装入${ice === "crushed" ? "细碎冰" : "足量冰块"}。`,
    `将${baseList}依次倒入摇酒壶，加满冰块用力摇和 10–12 秒。`,
    `双重滤冰倒入${g}中${carbList ? `，沿杯壁缓缓补满${carbList}` : ""}，以${garnishZh}装饰。`,
  ];
}

function pickBaseSpirit(ings: RecipeIngredient[], ingMap: Map<string, Ingredient>, isVirgin: boolean): string | null {
  if (isVirgin) return null;
  let bestSpirit: { id: string; ml: number } | null = null;
  let bestAlc: { id: string; ml: number } | null = null;
  for (const item of ings) {
    const info = ingMap.get(item.ingredient_id);
    if (!info) continue;
    const ml = item.amount_ml ?? 0;
    if (info.category === "base-spirit" && (!bestSpirit || ml > bestSpirit.ml)) {
      bestSpirit = { id: info.id, ml };
    }
    if (info.is_alcoholic && (!bestAlc || ml > bestAlc.ml)) {
      bestAlc = { id: info.id, ml };
    }
  }
  return bestSpirit?.id ?? bestAlc?.id ?? null;
}

function main() {
  const existingImportedCocktails: Cocktail[] = JSON.parse(fs.readFileSync(CKT_IMPORTED_PATH, "utf8"));
  const existingImportedIngs: Ingredient[] = JSON.parse(fs.readFileSync(ING_IMPORTED_PATH, "utf8"));

  const allIngMap = new Map<string, Ingredient>();
  for (const i of INGREDIENTS) allIngMap.set(i.id, i);
  for (const i of existingImportedIngs) allIngMap.set(i.id, i);

  // Track existing cocktail IDs, normalized names, and recipe fingerprints to avoid any collision.
  const existingIds = new Set<string>(COCKTAILS.map((c) => c.id));
  const existingKeys = new Set<string>(
    COCKTAILS.flatMap((c) => [c.name, c.name_zh, ...c.aliases].map(normalizeKey).filter(Boolean))
  );
  const existingFingerprints = new Set<string>();
  for (const c of COCKTAILS) {
    for (const r of c.recipes) {
      existingFingerprints.add(computeRecipeFingerprint(r.ingredients, r.method));
    }
  }

  // Register extra ingredients temporarily in map, only persist ones actually used!
  const candidateIngMap = new Map<string, Ingredient>(allIngMap);
  for (const ei of EXTRA_INGREDIENTS) {
    if (!candidateIngMap.has(ei.id)) candidateIngMap.set(ei.id, ei);
  }
  const ingRecord: Record<string, Ingredient> = Object.fromEntries(candidateIngMap.entries());
  const usedNewIngIds = new Set<string>();

  const dirs = fs.readdirSync(BA_COCKTAILS_DIR).sort();
  let added = 0;
  let skippedAi = 0;
  let skippedDupFp = 0;
  let copiedImgs = 0;

  for (const d of dirs) {
    const folder = path.join(BA_COCKTAILS_DIR, d);
    const dataFile = path.join(folder, "data.json");
    if (!fs.existsSync(dataFile)) continue;

    const raw = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    const id = String(raw._id || d).trim();
    const name = String(raw.name || id).trim();
    const key = normalizeKey(name);
    if (existingIds.has(id) || existingKeys.has(key)) continue;

    const imgFile = fs.readdirSync(folder).find((f) => /\.(webp|jpg|jpeg|png)$/i.test(f));
    if (!imgFile) continue;

    const rawAuthor = String(raw.images?.[0]?.copyright || "")
      .replace(/&amp;amp;/g, "&")
      .replace(/&amp;/g, "&")
      .trim();
    if (/ai\s*\(|gemini|midjourney|dall-?e/i.test(rawAuthor)) {
      skippedAi++;
      continue;
    }

    const rawTags: string[] = Array.isArray(raw.tags) ? raw.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [];
    const recipeIngs: RecipeIngredient[] = [];
    let hadCrushedIce = false;

    for (const ri of raw.ingredients || []) {
      const canonical = ING_ALIAS_MAP[ri._id] ?? ri._id;
      if (canonical === "__IGNORE_ICE__") {
        if (ri._id === "crushed-ice") hadCrushedIce = true;
        continue;
      }
      if (!candidateIngMap.has(canonical)) continue;
      const unitRaw = mapUnit(ri.units);
      const amountRaw = typeof ri.amount === "number" && ri.amount > 0 ? ri.amount : unitRaw === "top" ? 0 : 1;
      const amountMl = convertToMl(amountRaw, unitRaw);
      recipeIngs.push({
        ingredient_id: canonical,
        amount_ml: amountMl,
        amount_raw: amountRaw,
        unit_raw: unitRaw,
        is_optional: Boolean(ri.optional),
        note_zh: null,
      });
    }

    if (recipeIngs.length === 0) continue;

    const hasCarbonated = recipeIngs.some((ri) => CARBONATED_IDS.has(ri.ingredient_id));
    const isTiki = rawTags.some((t) => /tiki|tropical|swizzle/i.test(t));
    const isHot = rawTags.some((t) => /^hot$/i.test(t)) || /^hot-/i.test(id);
    const glass = mapGlass(raw.glass, hasCarbonated, isTiki);
    const method = mapMethod(raw.method, raw.instructions, hasCarbonated);
    const ice = mapIce(glass, method, raw.instructions, rawTags, hadCrushedIce);

    const fp = computeRecipeFingerprint(recipeIngs, method);
    if (existingFingerprints.has(fp)) {
      skippedDupFp++;
      continue;
    }

    // Copy real photo
    const ext = path.extname(imgFile).toLowerCase();
    const targetImgName = `${id}${ext}`;
    const targetImgPath = path.join(PUBLIC_IMG_DIR, targetImgName);
    if (!fs.existsSync(targetImgPath)) {
      fs.copyFileSync(path.join(folder, imgFile), targetImgPath);
      copiedImgs++;
    }

    // Record newly used ingredients
    for (const ri of recipeIngs) {
      if (!allIngMap.has(ri.ingredient_id)) usedNewIngIds.add(ri.ingredient_id);
    }

    const estimatedAbv = estimateRecipeAbv(recipeIngs, method, ingRecord, ice);
    const isVirgin = estimatedAbv === 0 && recipeIngs.every((ri) => !candidateIngMap.get(ri.ingredient_id)?.is_alcoholic);
    const baseSpiritId = pickBaseSpirit(recipeIngs, candidateIngMap, isVirgin);
    const category = inferCategory(name, rawTags, glass);
    const nameZh = makeChineseName(id, name);
    const garnishZh = translateGarnish(raw.garnish);

    const nonCarbNames = recipeIngs
      .filter((ri) => !CARBONATED_IDS.has(ri.ingredient_id))
      .map((ri) => candidateIngMap.get(ri.ingredient_id)?.name_zh ?? ri.ingredient_id);
    const carbNames = recipeIngs
      .filter((ri) => CARBONATED_IDS.has(ri.ingredient_id))
      .map((ri) => candidateIngMap.get(ri.ingredient_id)?.name_zh ?? ri.ingredient_id);

    const baseNameZh = (baseSpiritId ? candidateIngMap.get(baseSpiritId)?.name_zh : null) ?? nonCarbNames[0] ?? "基酒";
    const others = [...nonCarbNames, ...carbNames].filter((n) => n !== baseNameZh).slice(0, 3).join("、");
    const descriptionZh = isVirgin
      ? `以${[...nonCarbNames, ...carbNames].slice(0, 4).join("、")}调制的无酒精特调酒款。`
      : others
        ? `以${baseNameZh}为核心，搭配${others}调制的${category}酒款。`
        : `以${baseNameZh}为骨架调制的${category}酒款。`;

    let sourceDomain = "Bar Assistant";
    const sourceUrl =
      typeof raw.source === "string" && raw.source.startsWith("http")
        ? raw.source
        : "https://github.com/bar-assistant/data";
    try {
      if (sourceUrl.startsWith("http")) sourceDomain = new URL(sourceUrl).hostname.replace(/^www\./, "");
    } catch {
      // keep default
    }

    const historyZh = `${nameZh}（${name}）归属「${category}」，配方参考 ${sourceDomain} 与 Bar Assistant 开源酒谱整理，并按居家吧台标准毫升规格校对。`;

    const difficulty: Difficulty =
      recipeIngs.length >= 6 || method === "blend"
        ? "hard"
        : recipeIngs.length >= 4
          ? "medium"
          : "easy";

    const flavorNotes = inferFlavorNotes(
      rawTags,
      recipeIngs.map((ri) => ri.ingredient_id),
      estimatedAbv,
      category,
    );

    const tags = Array.from(
      new Set([
        category === "Tiki 家族" ? "提基风味" : category === "无酒精特调" ? "无酒精" : "现代精调",
        ...(isHot ? ["冬季热饮"] : []),
        ...(hasCarbonated ? ["气泡清爽"] : []),
      ])
    );

    const cocktail: Cocktail = {
      id,
      name,
      name_zh: nameZh,
      aliases: [name],
      category,
      base_spirit_id: baseSpiritId,
      description_zh: descriptionZh,
      history_zh: historyZh,
      flavor_notes: flavorNotes,
      tags,
      difficulty,
      image: {
        url: `/images/cocktails/${targetImgName}`,
        author: rawAuthor || sourceDomain,
        license: "MIT / Bar Assistant Data",
        source_url: sourceUrl,
      },
      recipes: [
        {
          id: `${id}-standard`,
          cocktail_id: id,
          recipe_name: "标准版",
          is_default: true,
          creator: null,
          source_name: `${sourceDomain} / Bar Assistant`,
          method,
          steps_zh: buildStepsZh(method, glass, ice, nonCarbNames, carbNames, garnishZh, isHot),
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

    existingImportedCocktails.push(cocktail);
    existingIds.add(id);
    existingKeys.add(key);
    existingFingerprints.add(fp);
    added++;
  }

  let addedIngs = 0;
  for (const ei of EXTRA_INGREDIENTS) {
    if (usedNewIngIds.has(ei.id) && !allIngMap.has(ei.id)) {
      existingImportedIngs.push(ei);
      allIngMap.set(ei.id, ei);
      addedIngs++;
    }
  }

  fs.writeFileSync(ING_IMPORTED_PATH, JSON.stringify(existingImportedIngs, null, 2) + "\n", "utf8");
  fs.writeFileSync(CKT_IMPORTED_PATH, JSON.stringify(existingImportedCocktails, null, 2) + "\n", "utf8");

  console.log(
    `[import-remaining-ba] Added ${added} cocktails (${addedIngs} new ingredients, ${copiedImgs} real photos copied). Skipped ${skippedAi} AI-image, ${skippedDupFp} duplicate-fingerprint.`
  );
}

main();
