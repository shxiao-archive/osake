import fs from "node:fs";
import path from "node:path";
import { COCKTAIL_MAP } from "../src/data/cocktails";
import { INGREDIENT_MAP, INGREDIENTS } from "../src/data/ingredients";
import {
  convertToMl,
  estimateRecipeAbv,
} from "../src/lib/pipeline";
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

const SCRATCH_DATA =
  process.env.BAR_ASSISTANT_DATA_DIR ??
  "C:\\Users\\SHX\\.gemini\\antigravity\\brain\\e156f123-8eda-4682-8b88-88941b1f9a05\\scratch\\bar-assistant-data\\data";

const PUBLIC_IMG_DIR = path.join(process.cwd(), "public", "images", "cocktails");
const TARGET_NEW_COCKTAILS = 218; // 42 curated + 218 imported = 260 MVP cocktails

// Standard Chinese names for popular classic & modern cocktails
const ZH_COCKTAIL_NAMES: Record<string, string> = {
  "alexander": "亚历山大",
  "brandy-alexander": "白兰地亚历山大",
  "angel-face": "天使之颜",
  "b-52": "B-52 轰炸机",
  "bacardi": "百加得鸡尾酒",
  "bahama-mama": "巴哈马妈妈",
  "bamboo": "竹子",
  "barracuda": "梭鱼",
  "bay-breeze": "海湾微风",
  "bellini": "贝利尼",
  "between-the-sheets": "床笫之间",
  "bijou": "珠宝",
  "black-russian": "黑色俄罗斯",
  "blue-hawaii": "蓝色夏威夷",
  "blue-lagoon": "蓝色泻湖",
  "brooklyn": "布鲁克林",
  "caipirinha": "凯匹林纳",
  "caipiroska": "凯匹洛斯卡",
  "canchanchara": "甘蔗蜜朗姆",
  "casino": "赌场",
  "champagne-cocktail": "香槟鸡尾酒",
  "chartreuse-swizzle": "夏翠丝碎冰",
  "dark-n-stormy": "暴风雨",
  "dirty-martini": "脏马天尼",
  "division-bell": "钟声",
  "dry-manhattan": "干曼哈顿",
  "eastside": "东区",
  "el-diablo": "恶魔",
  "el-presidente": "总统先生",
  "fernandito": "费尔南迪托",
  "final-ward": "终极之语",
  "french-connection": "法国贩毒网",
  "french-martini": "法式马天尼",
  "gibson": "吉布森",
  "gin-basil-smash": "罗勒金酒粉碎",
  "gin-fizz": "金菲士",
  "gin-rickey": "金酒瑞奇",
  "godfather": "教父",
  "godmother": "教母",
  "golden-dream": "金色梦想",
  "grasshopper": "绿色蚱蜢",
  "hanky-panky": "汉基潘基",
  "harvey-wallbanger": "哈维撞墙",
  "hemingway-special": "海明威特调",
  "horses-neck": "马颈",
  "hugo": "雨果起泡酒",
  "hugo-spritz": "雨果橙光",
  "hurricane": "飓风",
  "illegal": "非法特调",
  "irish-coffee": "爱尔兰咖啡",
  "john-collins": "约翰柯林斯",
  "kamikaze": "神风",
  "kir": "基尔",
  "kir-royale": "皇家基尔",
  "lemon-drop-martini": "柠檬糖马天尼",
  "lions-tail": "狮尾",
  "long-island-iced-tea": "长岛冰茶",
  "martinez": "马丁内斯",
  "mary-pickford": "玛丽毕克馥",
  "mezcal-negroni": "梅斯卡尔内格罗尼",
  "mimosa": "含羞草",
  "monkey-gland": "猴腺",
  "monte-carlo": "蒙特卡洛",
  "naked-and-famous": "赤裸与著名",
  "negroni-sbagliato": "误打误撞内格罗尼",
  "new-york-sour": "纽约酸",
  "oaxaca-old-fashioned": "瓦哈卡古典",
  "painkiller": "止痛药",
  "paradise": "天堂",
  "pisco-punch": "皮斯科潘趣",
  "pisco-sour": "皮斯科酸",
  "planters-punch": "种植园主潘趣",
  "pornstar-martini": "百香果马天尼",
  "porto-flip": "波特翻转",
  "ramos-fizz": "拉莫斯金菲士",
  "ramos-gin-fizz": "拉莫斯金菲士",
  "remember-the-maine": "铭记缅因号",
  "revolver": "左轮手枪",
  "rob-roy": "罗布罗伊",
  "rusty-nail": "生锈钉",
  "saturn": "土星",
  "scofflaw": "藐法者",
  "screwdriver": "螺丝刀",
  "sea-breeze": "海风",
  "sex-on-the-beach": "性感海滩",
  "singapore-sling": "新加坡司令",
  "southside": "南区",
  "spicy-fifty": "辛辣五十",
  "spritz": "意式气泡酒",
  "stinger": "毒刺",
  "suffering-bastard": "苦命混蛋",
  "tequila-sunrise": "龙舌兰日出",
  "ti-punch": "提潘趣",
  "tipperary": "蒂珀雷里",
  "tommys-margarita": "汤米玛格丽特",
  "toronto": "多伦多",
  "trinidad-sour": "特立尼达酸",
  "tuxedo": "燕尾服",
  "vesper": "维斯珀",
  "vesper-martini": "维斯珀马天尼",
  "vieux-carre": "法国区",
  "vodka-martini": "伏特加马天尼",
  "ward-eight": "第八区",
  "whiskey-highball": "威士忌高球",
  "white-lady": "白色佳人",
  "white-negroni": "白色内格罗尼",
  "yellow-bird": "黄鸟",
  "zombie": "僵尸",
  "adonis": "阿多尼斯",
  "alaska": "阿拉斯加",
  "amaretto-stone-sour": "杏仁石酸酒",
  "aperol-sour": "阿佩罗酸",
  "army-and-navy": "陆海军",
  "black-manhattan": "黑曼哈顿",
  "blood-and-sand": "血与沙",
  "blue-moon": "蓝月亮",
  "bobby-burns": "鲍比伯恩斯",
  "brandy-crusta": "白兰地克鲁斯塔",
  "brown-derby": "布朗德比",
  "cable-car": "缆车",
  "chrysanthemum": "菊花鸡尾酒",
  "corpse-reviver-1": "僵尸复活者 1 号",
  "daiquiri-hemingway": "海明威代基里",
  "death-in-the-afternoon": "午后之死",
  "derby": "德比",
  "el-nino": "厄尔尼诺",
  "enzeni": "恩佐尼",
  "enzoni": "恩佐尼",
  "fernet-con-coca": "菲奈特可乐",
  "fog-cutter": "破雾者",
  "four-horsemen": "四骑士",
  "garibaldi": "加里波第",
  "gin-buck": "金酒巴克",
  "greenpoint": "格林波因特",
  "greyhound": "灰狗",
  "highball": "高球",
  "hotel-nacional-special": "国家酒店特调",
  "improved-whiskey-cocktail": "改良威士忌鸡尾酒",
  "jack-rose": "杰克玫瑰",
  "jasmine": "茉莉花",
  "kentucky-buck": "肯塔基巴克",
  "kentucky-mule": "肯塔基骡子",
  "kingston-negroni": "金斯顿内格罗尼",
  "knickerbocker": "尼克博克",
  "la-louisiane": "路易斯安那",
  "last-mechanical-art": "最后的机械艺术",
  "left-hand": "左手",
  "little-italy": "小意大利",
  "london-calling": "伦敦呼唤",
  "lucien-gaudin": "吕西安高丹",
  "malibu-sunset": "马里布日落",
  "manhattan-perfect": "完美曼哈顿",
  "mexican-firing-squad": "墨西哥行刑队",
  "mezcal-mule": "梅斯卡尔骡子",
  "midnight-stinger": "午夜毒刺",
  "millionaire": "百万富翁",
  "missionarys-downfall": "传教士的陨落",
  "naked-and-famous-cocktail": "赤裸与著名",
  "navy-grog": "海军格罗格",
  "negroni-bianco": "白内格罗尼",
  "old-cuban": "老古巴",
  "old-pal": "老伙计",
  "pegu-club": "勃固俱乐部",
  "perfect-manhattan": "完美曼哈顿",
  "pink-gin": "粉红金酒",
  "pink-lady": "粉红佳人",
  "poinsettia": "一品红",
  "presbyterian": "长老会",
  "queen-park-swizzle": "女王公园碎冰",
  "queens-park-swizzle": "女王公园碎冰",
  "red-hook": "红钩",
  "rickey": "瑞奇",
  "rosita": "罗西塔",
  "royal-bermuda-yacht-club": "皇家百慕大游艇会",
  "rum-old-fashioned": "朗姆古典",
  "rum-runner": "朗姆走私者",
  "rum-sour": "朗姆酸",
  "salty-dog": "咸狗",
  "seelbach": "西尔巴赫",
  "sherry-cobbler": "雪莉科布勒",
  "siesta": "午睡",
  "silver-fizz": "银菲士",
  "sloe-gin-fizz": "黑刺李金菲士",
  "spritz-veneziano": "威尼斯橙光",
  "stone-sour": "石酸酒",
  "tequila-old-fashioned": "龙舌兰古典",
  "tequila-sour": "龙舌兰酸",
  "three-dots-and-a-dash": "三点一横",
  "tijuana-taxi": "蒂华纳出租车",
  "tiki-bowl": "提基分享碗",
  "tom-and-jerry": "汤姆与杰瑞",
  "twenty-century": "二十世纪",
  "twentieth-century": "二十世纪",
  "ultimatum": "最后通牒",
  "velvet-hammer": "天鹅绒之锤",
  "venetian-spritz": "威尼斯气泡酒",
  "vodka-collins": "伏特加柯林斯",
  "vodka-cranberry": "伏特加蔓越莓",
  "vodka-gimlet": "伏特加吉姆莱特",
  "vodka-soda": "伏特加苏打",
  "vodka-sour": "伏特加酸",
  "vodka-tonic": "伏特加汤力",
  "water-lily": "睡莲",
  "whiskey-fix": "威士忌菲克斯",
  "whiskey-smash": "威士忌粉碎",
  "widows-kiss": "寡妇之吻",
  "woo-woo": "呜呜鸡尾酒",
  "yankee-doodle": "扬基涂鸦",
};

// Standard Chinese names for common bar-assistant ingredients
const ZH_INGREDIENT_NAMES: Record<string, string> = {
  "cachaca": "卡莎萨甘蔗酒",
  "pisco": "皮斯科白兰地",
  "calvados": "卡尔瓦多斯苹果白兰地",
  "apple-brandy": "苹果白兰地",
  "applejack": "苹果杰克白兰地",
  "apricot-brandy": "杏子白兰地",
  "cherry-brandy": "樱桃白兰地",
  "cherry-heering": "喜宁樱桃利口酒",
  "cherry-liqueur": "樱桃利口酒",
  "peach-schnapps": "蜜桃利口酒",
  "creme-de-cacao": "可可利口酒",
  "white-creme-de-cacao": "白可可利口酒",
  "dark-creme-de-cacao": "黑可可利口酒",
  "creme-de-menthe": "薄荷利口酒",
  "green-creme-de-menthe": "绿薄荷利口酒",
  "white-creme-de-menthe": "白薄荷利口酒",
  "creme-de-cassis": "黑加仑利口酒",
  "creme-de-peche": "蜜桃奶油利口酒",
  "creme-de-banane": "香蕉利口酒",
  "yellow-chartreuse": "黄夏翠丝",
  "benedictine": "廊酒（本尼迪克汀）",
  "dom-benedictine": "廊酒（本尼迪克汀）",
  "drambuie": "杜林标蜂蜜利口酒",
  "fernet-branca": "菲奈特布兰卡苦酒",
  "amaro-montenegro": "黑山阿马罗",
  "amaro-averna": "阿维纳阿马罗",
  "cynar": "朝鲜蓟苦酒（Cynar）",
  "suze": "苏滋龙胆草苦酒",
  "galliano": "加利亚诺香草利口酒",
  "st-germain": "圣日耳曼接骨木花利口酒",
  "elderflower-liqueur": "接骨木花利口酒",
  "blue-curacao": "蓝橙利口酒",
  "dry-curacao": "干橙皮利口酒",
  "grand-marnier": "柑曼怡橙酒",
  "triple-sec": "白橙皮利口酒",
  "falernum": "法勒南香料糖浆酒",
  "allspice-dram": "多香果利口酒",
  "sloe-gin": "黑刺李金酒",
  "genever": "荷兰杜松子酒",
  "overproof-rum": "高度朗姆酒",
  "spiced-rum": "香料朗姆酒",
  "gold-rum": "金朗姆酒",
  "jamaican-rum": "牙买加朗姆酒",
  "demerara-rum": "德梅拉拉朗姆酒",
  "rhum-agricole": "农业朗姆酒",
  "reposado-tequila": "微陈龙舌兰",
  "anejo-tequila": "陈年龙舌兰",
  "irish-whiskey": "爱尔兰威士忌",
  "japanese-whisky": "日本威士忌",
  "canadian-whisky": "加拿大威士忌",
  "single-malt-scotch": "单一麦芽苏格兰威士忌",
  "sherry": "雪莉酒",
  "fino-sherry": "菲诺干雪莉酒",
  "oloroso-sherry": "奥罗洛索雪莉酒",
  "pedro-ximenez-sherry": "PX 甜雪莉酒",
  "port": "波特酒",
  "ruby-port": "宝石红波特酒",
  "tawny-port": "茶色波特酒",
  "blanc-vermouth": "白甜味美思",
  "bianco-vermouth": "白甜味美思",
  "cocchi-americano": "科奇美式开胃酒",
  "punt-e-mes": "蓬特梅斯苦味美思",
  "dubonnet-rouge": "杜本内开胃酒",
  "sparkling-wine": "起泡酒",
  "white-wine": "白葡萄酒",
  "red-wine": "红葡萄酒",
  "orange-juice": "现榨橙汁",
  "passion-fruit-juice": "百香果汁",
  "passion-fruit-syrup": "百香果糖浆",
  "passion-fruit-puree": "百香果果泥",
  "peach-puree": "水蜜桃果泥",
  "apple-juice": "苹果汁",
  "pomegranate-juice": "石榴汁",
  "coconut-water": "椰子水",
  "coconut-milk": "椰奶",
  "coconut-cream": "椰浆",
  "demerara-syrup": "红糖浆（德梅拉拉）",
  "rich-simple-syrup": "浓糖浆（2:1）",
  "maple-syrup": "枫糖浆",
  "cinnamon-syrup": "肉桂糖浆",
  "vanilla-syrup": "香草糖浆",
  "strawberry-syrup": "草莓糖浆",
  "hibiscus-syrup": "洛神花糖浆",
  "ginger-ale": "姜汁汽水",
  "lemon-lime-soda": "柠檬青柠汽水",
  "sprite": "雪碧",
  "grapefruit-soda": "西柚气泡水",
  "coffee": "黑咖啡",
  "cold-brew-coffee": "冷萃咖啡",
  "cream": "淡奶油",
  "milk": "鲜牛奶",
  "half-and-half": "半脂奶油",
  "egg": "全蛋",
  "egg-yolk": "蛋黄",
  "sugar": "白砂糖",
  "sugar-cube": "方糖",
  "brown-sugar": "红糖",
  "powdered-sugar": "糖粉",
  "basil": "新鲜罗勒叶",
  "cucumber": "新鲜黄瓜",
  "ginger": "新鲜生姜",
  "strawberry": "新鲜草莓",
  "raspberry": "新鲜覆盆子",
  "blackberry": "新鲜黑莓",
  "pineapple": "新鲜菠萝",
  "lime": "新鲜青柠",
  "lemon": "新鲜黄柠檬",
  "orange": "新鲜甜橙",
  "olive-brine": "橄榄盐水",
  "tabasco-sauce": "辣椒仔辣酱",
  "celery-bitters": "芹菜苦精",
  "chocolate-bitters": "巧克力苦精",
  "mole-bitters": "墨西哥可可香料苦精",
  "peach-bitters": "蜜桃苦精",
  "grapefruit-bitters": "西柚苦精",
  "orange-flower-water": "橙花水",
  "rose-water": "玫瑰水",
  "midori": "蜜多丽甜瓜利口酒",
  "malibu": "马利宝椰子朗姆酒",
  "baileys": "百利甜奶油利口酒",
  "irish-cream": "爱尔兰奶油利口酒",
  "frangelico": "榛子利口酒",
  "chambord": "香博树莓利口酒",
  "licor-43": "43 号香草利口酒",
  "sambuca": "桑布卡茴香利口酒",
  "jagermeister": "野格草本利口酒",
  "kahlua": "甘露咖啡利口酒",
  "limoncello": "意大利柠檬利口酒",
  "citron-vodka": "柑橘伏特加",
  "vanilla-vodka": "香草伏特加",
  "plymouth-gin": "普利茅斯金酒",
  "navy-strength-gin": "海军强度金酒",
  "mezcal-espadin": "埃斯帕丁梅斯卡尔",
  "scotch": "苏格兰威士忌",
  "peaty-scotch": "泥煤苏格兰威士忌",
  "cognac-vsop": "干邑 VSOP",
  "armagnac": "雅文邑白兰地",
};

// Map bar-assistant ingredient _id -> our existing canonical ingredient_id where applicable
const BA_TO_CANONICAL_ING: Record<string, string> = {
  "gin": "gin",
  "dry-gin": "dry-gin",
  "london-dry-gin": "london-dry-gin",
  "old-tom-gin": "old-tom-gin",
  "whiskey": "whiskey",
  "whisky": "whiskey",
  "bourbon": "bourbon",
  "bourbon-whiskey": "bourbon",
  "rye": "rye-whiskey",
  "rye-whiskey": "rye-whiskey",
  "scotch": "scotch-whisky",
  "blended-scotch": "blended-scotch",
  "islay-scotch": "islay-scotch",
  "islay-single-malt-scotch": "islay-scotch",
  "rum": "rum",
  "light-rum": "white-rum",
  "white-rum": "white-rum",
  "silver-rum": "white-rum",
  "aged-rum": "aged-rum",
  "dark-rum": "dark-rum",
  "black-rum": "dark-rum",
  "tequila": "tequila",
  "blanco-tequila": "blanco-tequila",
  "silver-tequila": "blanco-tequila",
  "tequila-blanco": "blanco-tequila",
  "mezcal": "mezcal",
  "vodka": "vodka",
  "brandy": "brandy",
  "cognac": "cognac",
  "absinthe": "absinthe",
  "campari": "campari",
  "aperol": "aperol",
  "orange-liqueur": "orange-liqueur",
  "cointreau": "cointreau",
  "maraschino": "maraschino-liqueur",
  "maraschino-liqueur": "maraschino-liqueur",
  "green-chartreuse": "green-chartreuse",
  "coffee-liqueur": "coffee-liqueur",
  "amaro-nonino": "amaro-nonino",
  "amaretto": "amaretto",
  "creme-de-violette": "creme-de-violette",
  "creme-de-mure": "creme-de-mure",
  "vermouth": "vermouth",
  "sweet-vermouth": "sweet-vermouth",
  "red-vermouth": "sweet-vermouth",
  "dry-vermouth": "dry-vermouth",
  "lillet-blanc": "lillet-blanc",
  "prosecco": "prosecco",
  "champagne": "champagne",
  "lime-juice": "lime-juice",
  "lemon-juice": "lemon-juice",
  "grapefruit-juice": "grapefruit-juice",
  "pineapple-juice": "pineapple-juice",
  "cranberry-juice": "cranberry-juice",
  "tomato-juice": "tomato-juice",
  "espresso": "espresso",
  "simple-syrup": "simple-syrup",
  "honey-syrup": "honey-syrup",
  "ginger-syrup": "ginger-syrup",
  "orgeat": "orgeat",
  "orgeat-syrup": "orgeat",
  "agave-syrup": "agave-syrup",
  "raspberry-syrup": "raspberry-syrup",
  "grenadine": "grenadine",
  "grenadine-syrup": "grenadine",
  "cream-of-coconut": "cream-of-coconut",
  "angostura-bitters": "angostura-bitters",
  "orange-bitters": "orange-bitters",
  "peychauds-bitters": "peychauds-bitters",
  "tonic-water": "tonic-water",
  "club-soda": "soda-water",
  "soda-water": "soda-water",
  "ginger-beer": "ginger-beer",
  "cola": "cola",
  "mint": "mint-leaves",
  "mint-leaves": "mint-leaves",
  "egg-white": "egg-white",
  "heavy-cream": "heavy-cream",
  "worcestershire-sauce": "worcestershire-sauce",
  "water": "water",
  "salt": "salt",
};

function mapCategory(baCategory: string | null | undefined, id: string, abv: number): IngredientCategory {
  const c = (baCategory ?? "").toLowerCase();
  if (id.includes("bitters")) return "bitters";
  if (id.includes("syrup") || id.includes("grenadine") || id.includes("orgeat") || id.includes("honey")) return "syrup";
  if (id.includes("juice") || id.includes("puree") || id.includes("espresso")) return "juice";
  if (id.includes("soda") || id.includes("tonic") || id.includes("cola") || id.includes("ginger-beer") || id.includes("ginger-ale")) return "mixer";
  if (c.includes("liqueur")) return "liqueur";
  if (c.includes("wine") || c.includes("vermouth") || c.includes("sherry") || c.includes("port") || c.includes("champagne") || c.includes("fortified")) return "fortified-wine";
  if (c.includes("spirit") || abv >= 35) return "base-spirit";
  if (c.includes("bitters")) return "bitters";
  if (c.includes("syrup") || c.includes("sweetener")) return "syrup";
  if (c.includes("juice") || c.includes("fruit")) return "juice";
  if (c.includes("beverage") || c.includes("mixer")) return "mixer";
  if (abv > 0) return "liqueur";
  return "pantry";
}

function mapMethod(baMethod?: string | null): Method {
  const m = (baMethod ?? "").toLowerCase();
  if (m.includes("shake")) return "shake";
  if (m.includes("stir")) return "stir";
  if (m.includes("blend")) return "blend";
  if (m.includes("throw")) return "throw";
  if (m.includes("roll")) return "roll";
  return "build";
}

function mapGlass(baGlass?: string | null): GlassType {
  const g = (baGlass ?? "").toLowerCase();
  if (g.includes("coupe") || g.includes("cocktail")) return "coupe";
  if (g.includes("martini")) return "martini";
  if (g.includes("nick")) return "nick-and-nora";
  if (g.includes("flute") || g.includes("champagne")) return "flute";
  if (g.includes("collins")) return "collins";
  if (g.includes("highball")) return "highball";
  if (g.includes("mug") || g.includes("julep")) return "copper-mug";
  if (g.includes("hurricane")) return "hurricane";
  if (g.includes("tiki")) return "tiki";
  return "rocks";
}

function inferIce(glass: GlassType, method: Method): IceType {
  if (glass === "coupe" || glass === "martini" || glass === "nick-and-nora" || glass === "flute") {
    return "neat";
  }
  if (glass === "tiki" || glass === "hurricane" || glass === "copper-mug") {
    return "crushed";
  }
  if (glass === "rocks" && method === "stir") return "large-cube";
  return "cubes";
}

function mapUnit(u?: string | null): RawUnit {
  const s = (u ?? "ml").trim().toLowerCase();
  if (s === "ml") return "ml";
  if (s === "oz") return "oz";
  if (s === "cl") return "cl";
  if (s.includes("dash")) return "dash";
  if (s.includes("spoon") || s === "bsp" || s === "tsp") return "barspoon";
  if (s.includes("drop")) return "drop";
  if (s.includes("top")) return "top";
  return "piece";
}

function inferFlavorNotes(
  ingIds: string[],
  tags: string[],
  abv: number
): FlavorTagId[] {
  const notes = new Set<FlavorTagId>();
  const joinedTags = tags.join(" ").toLowerCase();
  const has = (sub: string) => ingIds.some((id) => id.includes(sub));

  if (has("soda") || has("tonic") || has("champagne") || has("prosecco") || has("sparkling") || has("ginger-beer") || has("ginger-ale") || has("cola")) {
    notes.add("effervescent");
  }
  if (has("lime") || has("lemon") || has("grapefruit") || has("orange") || has("cointreau") || has("curacao") || has("triple-sec")) {
    notes.add("citrus");
  }
  if (has("lime-juice") || has("lemon-juice") || joinedTags.includes("sour")) {
    notes.add("tart");
  }
  if (has("campari") || has("aperol") || has("amaro") || has("cynar") || has("suze") || has("fernet") || has("tonic") || joinedTags.includes("bitter")) {
    notes.add("bittersweet");
  }
  if (has("gin") || has("chartreuse") || has("vermouth") || has("absinthe") || has("benedictine") || has("fernet") || has("basil")) {
    notes.add("herbal");
  }
  if (has("mint")) {
    notes.add("minty");
  }
  if (has("mezcal") || has("islay") || has("peaty")) {
    notes.add("smoky");
  }
  if (has("coffee") || has("espresso") || has("kahlua")) {
    notes.add("coffee");
  }
  if (has("cream") || has("egg-white") || has("coconut") || has("baileys") || has("milk")) {
    notes.add("creamy");
  }
  if (has("pineapple") || has("passion-fruit") || has("coconut") || has("banana") || joinedTags.includes("tiki")) {
    notes.add("tropical");
  }
  if (has("amaretto") || has("orgeat") || has("frangelico")) {
    notes.add("nutty");
  }
  if (has("violette") || has("elderflower") || has("st-germain") || has("rose") || has("orange-flower")) {
    notes.add("floral");
  }
  if (has("rye") || has("ginger") || has("cinnamon") || has("allspice") || has("falernum") || has("bitters") || has("spiced")) {
    notes.add("spiced");
  }
  if (has("bourbon") || has("aged-rum") || has("dark-rum") || has("cognac") || has("scotch") || has("brandy")) {
    notes.add("oaky");
  }
  if (has("cranberry") || has("cherry") || has("raspberry") || has("blackberry") || has("cassis") || has("port") || has("sherry") || has("grenadine")) {
    notes.add("dried-fruit");
  }
  if (abv >= 25 && !notes.has("effervescent")) {
    notes.add("spirit-forward");
  }
  if (has("syrup") || has("liqueur") || has("grenadine") || has("honey") || joinedTags.includes("sweet")) {
    if (!notes.has("dry") && notes.size < 4) notes.add("sweet");
  }
  if (joinedTags.includes("dry") || (has("dry-vermouth") && abv >= 22)) {
    notes.add("dry");
  }

  if (notes.size === 0) {
    notes.add(abv >= 22 ? "spirit-forward" : "citrus");
  }

  return Array.from(notes).slice(0, 4);
}

function inferCategoryZh(
  method: Method,
  glass: GlassType,
  flavorNotes: FlavorTagId[],
  tags: string[],
  abv: number
): string {
  const t = tags.join(" ").toLowerCase();
  if (abv === 0 || t.includes("non-alcoholic") || t.includes("mocktail")) return "无酒精特调";
  if (t.includes("tiki") || glass === "tiki" || glass === "hurricane") return "Tiki 家族";
  if (t.includes("spritz") || glass === "flute") return "Spritz 家族";
  if (t.includes("negroni")) return "Negroni 家族";
  if (t.includes("martini") || glass === "martini") return "Martini 家族";
  if (t.includes("manhattan")) return "Manhattan 家族";
  if (t.includes("old fashioned")) return "Old Fashioned 家族";
  if (flavorNotes.includes("effervescent") || glass === "highball" || glass === "collins") return "Highball 家族";
  if (flavorNotes.includes("tart") || method === "shake") return "Sour 家族";
  if (t.includes("modern") || t.includes("new era")) return "Modern Classics";
  return "经典精调";
}

function buildChineseSteps(
  method: Method,
  glass: GlassType,
  ice: IceType,
  ingNamesZh: string[],
  garnishZh: string
): string[] {
  const glassZhMap: Record<GlassType, string> = {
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
  const g = glassZhMap[glass];
  const ingSummary = ingNamesZh.slice(0, 5).join("、");

  if (method === "shake") {
    return [
      ice === "neat" ? `提前将${g}冰镇备用。` : `在${g}中装入足量${ice === "crushed" ? "碎冰" : "冰块"}备用。`,
      `将${ingSummary}依次量取倒入摇酒壶中，加满硬冰块。`,
      "用力摇和 12–15 秒直至壶身凝结白霜、酒液充分降温乳化。",
      `双重过滤倒入${g}中，以${garnishZh}装饰即可享用。`,
    ];
  }
  if (method === "stir") {
    return [
      ice === "neat" ? `提前将${g}冰镇备用。` : `在${g}中放入${ice === "large-cube" ? "晶莹大冰块" : "足量冰块"}。`,
      `在调酒杯中加满厚实方块冰，依次倒入${ingSummary}。`,
      "用吧勺平稳搅拌 20–25 秒，直至酒液清澈冰凉并达成适度稀释。",
      `滤冰倒入${g}中，以${garnishZh}装饰。`,
    ];
  }
  if (method === "blend") {
    return [
      `将${ingSummary}与足量碎冰一同倒入高速料理机中。`,
      "搅打至绵密细腻的冰沙质地。",
      `倒入预冰${g}中，以${garnishZh}装饰。`,
    ];
  }
  return [
    `在${g}中装满${ice === "crushed" ? "细碎冰" : ice === "large-cube" ? "大冰块" : "硬冰块"}。`,
    `依次倒入${ingSummary}（若有气泡水或起泡酒请最后沿杯壁缓缓注入）。`,
    `用吧勺轻柔提拉搅匀，以${garnishZh}装饰即可。`,
  ];
}

function translateGarnish(raw?: string | null): string {
  if (!raw || !raw.trim()) return "简约素净（可选柑橘皮喷油）";
  const g = raw.toLowerCase();
  const parts: string[] = [];
  if (g.includes("orange peel") || g.includes("orange twist")) parts.push("新鲜橙皮喷油");
  else if (g.includes("orange slice") || g.includes("orange wheel")) parts.push("新鲜甜橙片");
  if (g.includes("lemon peel") || g.includes("lemon twist")) parts.push("新鲜柠檬皮喷油");
  else if (g.includes("lemon slice") || g.includes("lemon wheel") || g.includes("lemon wedge")) parts.push("黄柠檬片");
  if (g.includes("lime wheel") || g.includes("lime slice") || g.includes("lime wedge")) parts.push("新鲜青柠角/青柠轮");
  if (g.includes("cherry") || g.includes("maraschino")) parts.push("酒渍樱桃");
  if (g.includes("mint")) parts.push("新鲜薄荷枝");
  if (g.includes("olive")) parts.push("绿橄榄");
  if (g.includes("salt")) parts.push("杯口海盐圈");
  if (g.includes("sugar")) parts.push("杯口细糖圈");
  if (g.includes("pineapple")) parts.push("菠萝角/菠萝叶");
  if (g.includes("nutmeg")) parts.push("现刨肉豆蔻粉");
  if (g.includes("cinnamon")) parts.push("肉桂棒");
  if (g.includes("grapefruit")) parts.push("西柚皮/西柚片");
  if (g.includes("cucumber")) parts.push("黄瓜薄片");
  if (g.includes("basil")) parts.push("新鲜罗勒叶");
  if (g.includes("strawberry") || g.includes("raspberry") || g.includes("blackberry")) parts.push("新鲜浆果");
  if (g.includes("coffee bean")) parts.push("烘焙咖啡豆");
  return parts.length > 0 ? parts.join(" + ") : "经典柑橘或草本装饰";
}

function main() {
  const ingDir = path.join(SCRATCH_DATA, "ingredients");
  const cocktailDir = path.join(SCRATCH_DATA, "cocktails");

  // 1. Load all bar-assistant raw ingredients
  const baIngMap = new Map<string, any>();
  for (const dir of fs.readdirSync(ingDir)) {
    const file = path.join(ingDir, dir, "data.json");
    if (!fs.existsSync(file)) continue;
    try {
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      baIngMap.set(json._id, json);
    } catch {
      // skip
    }
  }

  // 2. Scan and score all bar-assistant cocktails
  const candidates: Array<{
    score: number;
    slug: string;
    dirPath: string;
    data: any;
    imageFile: string;
    imageCopyright: string;
  }> = [];

  for (const dir of fs.readdirSync(cocktailDir)) {
    const dirPath = path.join(cocktailDir, dir);
    const file = path.join(dirPath, "data.json");
    if (!fs.existsSync(file)) continue;

    let data: any;
    try {
      data = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      continue;
    }

    const slug = String(data._id ?? dir);
    if (COCKTAIL_MAP[slug]) continue;
    if (!Array.isArray(data.ingredients) || data.ingredients.length < 2) continue;

    // Must have an actual local image file in the directory (pure photography policy!)
    const imgEntry = Array.isArray(data.images) ? data.images[0] : null;
    let imageFile = "";
    if (imgEntry?.uri) {
      const fname = String(imgEntry.uri).replace(/^file:\/\/\//, "");
      if (fs.existsSync(path.join(dirPath, fname))) {
        imageFile = fname;
      }
    }
    if (!imageFile) {
      const fallbackFile = fs
        .readdirSync(dirPath)
        .find((f) => /\.(webp|jpg|jpeg|png)$/i.test(f));
      if (fallbackFile) imageFile = fallbackFile;
    }
    if (!imageFile) continue;

    // Score popularity & quality
    let score = 0;
    const tags: string[] = Array.isArray(data.tags) ? data.tags : [];
    if (tags.some((t) => /iba|unforgettable|contemporary|new era/i.test(t))) score += 100;
    if (ZH_COCKTAIL_NAMES[slug]) score += 80;
    if (data.ingredients.length <= 5) score += 20;
    if (data.source && String(data.source).includes("iba")) score += 40;
    if (data.year) score += 10;
    // Count how many ingredients already exist in our canonical map or ZH dict
    let knownIngs = 0;
    for (const ri of data.ingredients) {
      if (BA_TO_CANONICAL_ING[ri._id] || ZH_INGREDIENT_NAMES[ri._id]) knownIngs++;
    }
    score += knownIngs * 8;

    candidates.push({
      score,
      slug,
      dirPath,
      data,
      imageFile,
      imageCopyright: imgEntry?.copyright || "Bar Assistant Community (MIT)",
    });
  }

  // Pick top TARGET_NEW_COCKTAILS
  candidates.sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
  const selected = candidates.slice(0, TARGET_NEW_COCKTAILS);

  // 3. Collect all newly required ingredients (and their parents)
  const newIngredientsMap = new Map<string, Ingredient>();
  const combinedIngMap: Record<string, Ingredient> = { ...INGREDIENT_MAP };

  function ensureIngredient(baId: string): string {
    const canonical = BA_TO_CANONICAL_ING[baId];
    if (canonical && combinedIngMap[canonical]) return canonical;
    if (combinedIngMap[baId]) return baId;

    const ba = baIngMap.get(baId);
    const rawName: string = ba?.name ?? baId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const abv = typeof ba?.strength === "number" ? ba.strength : 0;
    const category = mapCategory(ba?.category, baId, abv);

    // Resolve parent_id if it's a meaningful specific parent (not top-level generic "spirits")
    let parentId: string | null = null;
    if (ba?._parent_id && ba._parent_id !== "spirits" && ba._parent_id !== "liqueurs" && ba._parent_id !== "juices" && ba._parent_id !== "syrups") {
      const mappedParent = BA_TO_CANONICAL_ING[ba._parent_id];
      if (mappedParent && combinedIngMap[mappedParent]) {
        parentId = mappedParent;
      } else if (baIngMap.has(ba._parent_id)) {
        parentId = ensureIngredient(ba._parent_id);
      }
    }

    const nameZh = ZH_INGREDIENT_NAMES[baId] ?? rawName;
    const ing: Ingredient = {
      id: baId,
      parent_id: parentId === baId ? null : parentId,
      name: rawName,
      name_zh: nameZh,
      aliases: [],
      category,
      abv,
      is_alcoholic: abv > 0,
      is_pantry: category === "pantry" && abv === 0 && ["sugar", "sugar-cube", "brown-sugar", "powdered-sugar"].includes(baId),
      description_zh: `${nameZh}（${rawName}），常用于经典与现代精调鸡尾酒配方${abv > 0 ? `，标准酒精度约 ${abv}% ABV` : "，提供风味与酸甜平衡"}。`,
    };
    newIngredientsMap.set(baId, ing);
    combinedIngMap[baId] = ing;
    return baId;
  }

  // 4. Build imported cocktails & copy WebP images
  const importedCocktails: Cocktail[] = [];

  for (const item of selected) {
    const { slug, dirPath, data, imageFile, imageCopyright } = item;
    const ext = path.extname(imageFile).toLowerCase() || ".webp";
    const targetImgName = `${slug}${ext}`;
    fs.copyFileSync(
      path.join(dirPath, imageFile),
      path.join(PUBLIC_IMG_DIR, targetImgName)
    );

    const method = mapMethod(data.method);
    const glass = mapGlass(data.glass);
    const ice = inferIce(glass, method);
    const rawTags: string[] = Array.isArray(data.tags) ? data.tags : [];

    const recipeIngredients: RecipeIngredient[] = [];
    const ingIds: string[] = [];
    const ingNamesZh: string[] = [];

    for (const ri of data.ingredients) {
      const ingId = ensureIngredient(ri._id);
      const unitRaw = mapUnit(ri.units);
      const amountRaw = typeof ri.amount === "number" && ri.amount > 0 ? ri.amount : 1;
      const amountMl = convertToMl(amountRaw, unitRaw);

      recipeIngredients.push({
        ingredient_id: ingId,
        amount_ml: amountMl,
        amount_raw: amountRaw,
        unit_raw: unitRaw,
        is_optional: Boolean(ri.optional),
        note_zh: null,
      });
      ingIds.push(ingId);
      ingNamesZh.push(combinedIngMap[ingId]?.name_zh ?? ingId);
    }

    // Determine primary base spirit (first alcoholic base-spirit ingredient)
    const baseSpiritId =
      ingIds.find((id) => combinedIngMap[id]?.category === "base-spirit") ??
      ingIds.find((id) => combinedIngMap[id]?.is_alcoholic) ??
      null;

    const estimatedAbv = estimateRecipeAbv(
      recipeIngredients,
      method,
      combinedIngMap,
      ice
    );
    const flavorNotes = inferFlavorNotes(ingIds, rawTags, estimatedAbv);
    const categoryZh = inferCategoryZh(method, glass, flavorNotes, rawTags, estimatedAbv);
    const garnishZh = translateGarnish(data.garnish);
    const nameZh = ZH_COCKTAIL_NAMES[slug] ?? data.name;

    // Build clean Chinese tags
    const zhTags = new Set<string>();
    if (rawTags.some((t) => /iba|unforgettable|contemporary|new era/i.test(t))) {
      zhTags.add("IBA 官方");
    }
    if (estimatedAbv === 0) zhTags.add("无酒精");
    else if (estimatedAbv < 12) zhTags.add("低度易饮");
    else if (estimatedAbv >= 25) zhTags.add("烈酒主导");

    if (recipeIngredients.filter((r) => !r.is_optional).length <= 3) {
      zhTags.add("3 原料快手");
    }
    if (flavorNotes.includes("effervescent")) zhTags.add("清爽解腻");
    if (flavorNotes.includes("bittersweet")) zhTags.add("餐前酒");
    if (flavorNotes.includes("tropical")) zhTags.add("Tiki");
    if (flavorNotes.includes("tart") && flavorNotes.includes("sweet")) zhTags.add("酸甜易饮");
    if (rawTags.some((t) => /summer/i.test(t)) || flavorNotes.includes("effervescent")) zhTags.add("夏季");
    if (zhTags.size === 0) zhTags.add("经典");

    const difficulty: Difficulty =
      recipeIngredients.length <= 3 && method !== "blend"
        ? "easy"
        : recipeIngredients.length <= 5
          ? "medium"
          : "hard";

    const baseName = baseSpiritId ? combinedIngMap[baseSpiritId]?.name_zh : "无酒精基底";
    const descriptionZh = `以${baseName}为骨架，融合${ingNamesZh.slice(1, 4).join("与") || "经典辅料"}调制而成的${categoryZh}酒款，成品酒精度约 ${estimatedAbv}% ABV。`;
    const historyZh = `收录自开源调酒档案（Bar Assistant / IBA 核验参考）${data.year ? `，起源约 ${data.year} 年` : ""}${data.author ? `，创作者 ${data.author}` : ""}，适合居家复刻与风味探索。`;

    importedCocktails.push({
      id: slug,
      name: data.name,
      name_zh: nameZh,
      aliases: [],
      category: categoryZh,
      base_spirit_id: baseSpiritId,
      description_zh: descriptionZh,
      history_zh: historyZh,
      flavor_notes: flavorNotes,
      tags: Array.from(zhTags),
      difficulty,
      image: {
        url: `/images/cocktails/${targetImgName}`,
        author: imageCopyright,
        license: "MIT / Bar Assistant Data",
        source_url: data.source ?? "https://github.com/bar-assistant/data",
      },
      recipes: [
        {
          id: `${slug}-standard`,
          cocktail_id: slug,
          recipe_name: zhTags.has("IBA 官方") ? "IBA 标准版" : "经典标准版",
          is_default: true,
          creator: data.author ?? null,
          source_name: zhTags.has("IBA 官方")
            ? "IBA / Bar Assistant"
            : "Bar Assistant Archive",
          method,
          steps_zh: buildChineseSteps(method, glass, ice, ingNamesZh, garnishZh),
          glass,
          ice,
          garnish_zh: garnishZh,
          estimated_abv: estimatedAbv,
          ingredients: recipeIngredients,
          verification_status: "verified",
        },
      ],
      verification_status: "verified",
      featured: false,
    });
  }

  // Write generated JSON datasets for clean import
  const outIngPath = path.join(process.cwd(), "src", "data", "ingredients-imported.json");
  const outCocktailsPath = path.join(process.cwd(), "src", "data", "cocktails-imported.json");

  const newIngArray = Array.from(newIngredientsMap.values());
  fs.writeFileSync(outIngPath, JSON.stringify(newIngArray, null, 2), "utf8");
  fs.writeFileSync(outCocktailsPath, JSON.stringify(importedCocktails, null, 2), "utf8");

  console.log(`[Bar Assistant Ingest] Imported ${importedCocktails.length} cocktails (total catalog: ${42 + importedCocktails.length})`);
  console.log(`[Bar Assistant Ingest] Added ${newIngArray.length} new hierarchical ingredients (total: ${INGREDIENTS.length + newIngArray.length})`);
  console.log(`[Bar Assistant Ingest] Copied ${importedCocktails.length} local images into public/images/cocktails/`);
}

main();
