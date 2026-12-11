import { INGREDIENT_MAP } from "@/data/ingredients";
import { convertToMl, estimateRecipeAbv } from "@/lib/pipeline";
import type { GlassType, IceType, Method, RawUnit, Recipe, RecipeIngredient } from "@/types/cocktail";

interface VariantIngredientInput {
  id: string;
  amount: number;
  unit?: RawUnit;
  optional?: boolean;
  note?: string;
}

interface VariantDef {
  suffix: string;
  recipe_name: string;
  creator: string | null;
  source_name: string;
  method: Method;
  glass: GlassType;
  ice: IceType;
  garnish_zh: string;
  steps_zh: string[];
  ingredients: VariantIngredientInput[];
}

function buildVariant(cocktailId: string, def: VariantDef): Recipe {
  const ingredients: RecipeIngredient[] = def.ingredients.map((item) => {
    const unitRaw: RawUnit = item.unit ?? "ml";
    const amountMl = convertToMl(item.amount, unitRaw);
    return {
      ingredient_id: item.id,
      amount_ml: amountMl,
      amount_raw: item.amount,
      unit_raw: unitRaw,
      is_optional: Boolean(item.optional),
      note_zh: item.note ?? null,
    };
  });

  const estimated_abv = estimateRecipeAbv(ingredients, def.method, INGREDIENT_MAP, def.ice);

  return {
    id: `${cocktailId}-${def.suffix}`,
    cocktail_id: cocktailId,
    recipe_name: def.recipe_name,
    is_default: false,
    creator: def.creator,
    source_name: def.source_name,
    method: def.method,
    steps_zh: def.steps_zh,
    glass: def.glass,
    ice: def.ice,
    garnish_zh: def.garnish_zh,
    estimated_abv,
    ingredients,
    verification_status: "verified",
  };
}

const RAW_VARIANTS: Record<string, VariantDef[]> = {
  "whiskey-sour": [
    {
      suffix: "morgenthaler",
      recipe_name: "无蛋清清爽版（居家快手）",
      creator: "Classic Home Bartending",
      source_name: "Difford's Guide / Classic",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "柠檬皮与酒渍樱桃",
      steps_zh: [
        "在摇酒壶中依次倒入波本威士忌、鲜榨柠檬汁、简易糖浆与安格仕苦精。",
        "加满冰块用力摇和 10–12 秒至充分冰镇。",
        "滤冰倒入装有大冰块的古典杯中，以柠檬皮喷香并点缀樱桃。",
      ],
      ingredients: [
        { id: "bourbon", amount: 60, note: "推荐 45% 以上高酒精度波本" },
        { id: "lemon-juice", amount: 25, note: "鲜榨" },
        { id: "simple-syrup", amount: 20, note: "1:1 糖浆" },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  daiquiri: [
    {
      suffix: "diffords",
      recipe_name: "现代黄金比例版（8:3:2）",
      creator: "Modern Craft Standard",
      source_name: "Difford's Guide / Death & Co",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "极薄青柠片",
      steps_zh: [
        "提前将碟形香槟杯冰镇至起霜。",
        "在摇酒壶中加入白朗姆酒、鲜榨青柠汁与 2:1 浓糖浆（或 15ml 1:1 糖浆）。",
        "加满硬质冰块大力摇和 10–12 秒，双重滤冰倒入杯中。",
      ],
      ingredients: [
        { id: "white-rum", amount: 60, note: "古巴或牙买加陈年过滤白朗姆" },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
        { id: "simple-syrup", amount: 15, note: "喜干爽可减至 12.5ml" },
      ],
    },
  ],
  margarita: [
    {
      suffix: "cadillac-reposado",
      recipe_name: "凯迪拉克微陈龙舌兰版（8:4:3）",
      creator: "Modern Craft Bartending",
      source_name: "Difford's Guide / Liquor.com",
      method: "shake",
      glass: "rocks",
      ice: "cubes",
      garnish_zh: "青柠角与半圈海盐口",
      steps_zh: [
        "在摇酒壶中依次倒入微陈龙舌兰、金万利、鲜榨青柠汁与少量龙舌兰糖浆。",
        "加满冰块用力摇和 10–12 秒，滤冰倒入半圈抹盐的古典杯中。",
      ],
      ingredients: [
        { id: "tequila-reposado", amount: 50, note: "橡木陈年更圆润" },
        { id: "grand-marnier", amount: 25 },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
        { id: "agave-syrup", amount: 7.5 },
      ],
    },
  ],
  mojito: [
    {
      suffix: "shaken-modern",
      recipe_name: "轻摇提香版（现代精调）",
      creator: "Modern Craft Bartending",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "collins",
      ice: "cubes",
      garnish_zh: "拍香薄荷顶枝与青柠轮",
      steps_zh: [
        "将薄荷叶轻拍后与白朗姆、青柠汁、简易糖浆一同放入摇酒壶。",
        "加入 3–4 块大冰轻柔摇和 5 秒（避免摇碎薄荷产生青草苦味）。",
        "滤入装满冰块的柯林斯杯，沿杯壁补满苏打水并轻提搅拌。",
      ],
      ingredients: [
        { id: "white-rum", amount: 50 },
        { id: "lime-juice", amount: 25, note: "鲜榨" },
        { id: "simple-syrup", amount: 20 },
        { id: "mint-leaves", amount: 8, unit: "piece", note: "整叶轻拍" },
        { id: "soda-water", amount: 60, unit: "top" },
      ],
    },
  ],
  manhattan: [
    {
      suffix: "perfect",
      recipe_name: "完美曼哈顿（甜干味美思各半）",
      creator: "Classic American Bar",
      source_name: "Difford's Guide / Savoy",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "柠檬皮喷油与酒渍樱桃",
      steps_zh: [
        "在调酒杯中加满厚实方块冰，依次倒入黑麦威士忌、甜味美思、干味美思与安格仕苦精。",
        "平稳搅拌 20–25 秒至酒体冰凉丝滑。",
        "滤冰倒入冰镇尼克诺拉杯中，以柠檬皮喷香装饰。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 60 },
        { id: "sweet-vermouth", amount: 15 },
        { id: "dry-vermouth", amount: 15 },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  "gin-tonic": [
    {
      suffix: "spanish-copa",
      recipe_name: "西班牙大肚杯 1:2 浓香版",
      creator: "Spanish Gin & Tonic Tradition",
      source_name: "Difford's Guide",
      method: "build",
      glass: "coupe",
      ice: "cubes",
      garnish_zh: "大块西柚皮与迷迭香",
      steps_zh: [
        "在宽口红酒杯中填满大块硬冰，旋转冰块给杯壁降温后倒掉融水。",
        "倒入伦敦干金，再沿吧勺缓缓注入冰镇汤力水保留最大气泡感。",
        "轻提搅拌一下，放上西柚皮与拍香的迷迭香枝。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 50 },
        { id: "tonic-water", amount: 100, note: "1:2 比例更突出金酒植物香" },
      ],
    },
  ],
  "espresso-martini": [
    {
      suffix: "diffords-rich",
      recipe_name: "醇厚微甜版（减糖加咖啡）",
      creator: "Difford's Guide Spec",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "三颗烘焙咖啡豆",
      steps_zh: [
        "提前萃好意式浓缩咖啡并略微放凉，避免过度融冰。",
        "将伏特加、浓缩咖啡、咖啡利口酒与少量糖浆加入摇酒壶，加满冰块用力摇和 12–15 秒打出绵密油脂泡沫。",
        "双重滤冰倒入冰镇杯中，点缀三颗咖啡豆。",
      ],
      ingredients: [
        { id: "vodka", amount: 45 },
        { id: "espresso", amount: 30, note: "现萃冷却" },
        { id: "coffee-liqueur", amount: 22.5, note: "推荐低甜度咖啡利口酒" },
        { id: "simple-syrup", amount: 5, optional: true, note: "按口味微调" },
      ],
    },
  ],
  "aperol-spritz": [
    {
      suffix: "venetian-dry",
      recipe_name: "威尼斯干爽版（4:2:1）",
      creator: "Venetian Aperitivo",
      source_name: "Punch / Difford's Guide",
      method: "build",
      glass: "coupe",
      ice: "cubes",
      garnish_zh: "新鲜橙片与青橄榄",
      steps_zh: [
        "在大肚葡萄酒杯中装满冰块。",
        "先倒普罗塞克起泡酒，再沿冰块缓慢倒入阿佩罗与苏打水（防沉底）。",
        "轻提一下即可，放上鲜橙片。",
      ],
      ingredients: [
        { id: "prosecco", amount: 100, note: "极干型 Brut 最佳" },
        { id: "aperol", amount: 50 },
        { id: "soda-water", amount: 25 },
      ],
    },
  ],
  sidecar: [
    {
      suffix: "french-school",
      recipe_name: "法式等比干爽版（1:1:1）",
      creator: "Harry MacElhone (Harry's New York Bar)",
      source_name: "Savoy Cocktail Book (1930)",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "半圈细砂糖口与橙皮",
      steps_zh: [
        "将冰镇碟形杯半圈蘸柠檬汁并滚上细砂糖。",
        "将干邑、君度与鲜榨柠檬汁按经典 1:1:1 倒入摇酒壶，加满冰块大力摇和 10–12 秒。",
        "双重滤冰倒入杯中，以橙皮喷香装饰。",
      ],
      ingredients: [
        { id: "cognac", amount: 30, note: "VSOP 干邑" },
        { id: "cointreau", amount: 30 },
        { id: "lemon-juice", amount: 30, note: "鲜榨" },
      ],
    },
  ],
  "moscow-mule": [
    {
      suffix: "spicy-ginger",
      recipe_name: "辛辣鲜姜加强版",
      creator: "Modern Craft Bartending",
      source_name: "Difford's Guide",
      method: "build",
      glass: "copper-mug",
      ice: "cubes",
      garnish_zh: "青柠角与薄荷枝",
      steps_zh: [
        "在铜杯中装满冰块，倒入伏特加、鲜榨青柠汁与姜汁糖浆。",
        "补满冰镇姜汁啤酒，滴入安格仕苦精增加香料收尾。",
        "轻提搅拌 2 下，插上青柠角与薄荷枝。",
      ],
      ingredients: [
        { id: "vodka", amount: 50 },
        { id: "lime-juice", amount: 20, note: "鲜榨" },
        { id: "ginger-syrup", amount: 10, note: "提升鲜姜辣度" },
        { id: "ginger-beer", amount: 90, unit: "top" },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  paloma: [
    {
      suffix: "fresh-grapefruit",
      recipe_name: "鲜榨西柚精调版",
      creator: "Modern Craft Standard",
      source_name: "Liquor.com / Punch",
      method: "shake",
      glass: "highball",
      ice: "cubes",
      garnish_zh: "盐口与鲜西柚角",
      steps_zh: [
        "高球杯半圈抹盐并装满冰块。",
        "将龙舌兰、鲜榨红西柚汁、青柠汁与龙舌兰糖浆摇和 8 秒后滤入杯中。",
        "补满冰镇苏打水，轻轻提拉混合。",
      ],
      ingredients: [
        { id: "blanco-tequila", amount: 50 },
        { id: "grapefruit-juice", amount: 60, note: "鲜榨红西柚汁" },
        { id: "lime-juice", amount: 15, note: "鲜榨" },
        { id: "agave-syrup", amount: 10 },
        { id: "soda-water", amount: 45, unit: "top" },
      ],
    },
  ],
  "mai-tai": [
    {
      suffix: "smugglers-cove",
      recipe_name: "Smuggler's Cove 现代提基标杆版",
      creator: "Martin Cate (Smuggler's Cove)",
      source_name: "Smuggler's Cove",
      method: "shake",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "倒扣半颗青柠壳与茂盛薄荷枝",
      steps_zh: [
        "将牙买加陈年朗姆、橙皮库拉索、青柠汁、杏仁糖浆与红糖浆全部倒入摇酒壶。",
        "加入足量碎冰与 2 块方冰大力摇和 10 秒，连冰带酒直接倒入古典杯。",
        "顶部再堆满碎冰，倒扣榨过的半颗青柠壳并插上茂盛薄荷。",
      ],
      ingredients: [
        { id: "jamaican-rum", amount: 60, note: "推荐高酯牙买加陈年朗姆" },
        { id: "orange-curacao", amount: 15 },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
        { id: "orgeat", amount: 7.5 },
        { id: "demerara-syrup", amount: 7.5, note: "2:1 浓红糖浆" },
      ],
    },
  ],
  "last-word": [
    {
      suffix: "final-ratio-modern",
      recipe_name: "减甜高酒感现代版（绿查特主调）",
      creator: "Modern Craft Bartending",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "马拉斯奇诺酒渍樱桃",
      steps_zh: [
        "将伦敦干金、绿查特酒、黑樱桃利口酒与鲜榨青柠汁倒入摇酒壶。",
        "加满硬质冰块大力摇和 12 秒，双重滤冰倒入冰镇尼克诺拉杯。",
        "放入一颗酒渍樱桃点缀。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 25 },
        { id: "green-chartreuse", amount: 25 },
        { id: "maraschino-liqueur", amount: 20, note: "略微减量避免过甜" },
        { id: "lime-juice", amount: 25, note: "鲜榨" },
      ],
    },
  ],
  penicillin: [
    {
      suffix: "home-ginger-honey",
      recipe_name: "居家蜂蜜姜汁直调版（免单独熬姜浆）",
      creator: "Sam Ross (Home Adaptation)",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "糖渍姜片或鲜柠檬皮",
      steps_zh: [
        "在摇酒壶中放入 3 片去皮鲜姜轻捣出汁，再加入调和苏威、柠檬汁与蜂蜜糖浆。",
        "加满冰块用力摇和 12 秒，用细滤网双重滤入装有大冰块的古典杯。",
        "沿吧勺背面缓缓漂浮艾雷岛泥煤威士忌。",
      ],
      ingredients: [
        { id: "blended-scotch", amount: 60 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "honey-syrup", amount: 22.5, note: "2:1 蜂蜜糖浆" },
        { id: "islay-scotch", amount: 7.5, note: "最后漂浮顶层" },
      ],
    },
  ],
  americano: [
    {
      suffix: "tall-refreshing",
      recipe_name: "高球清爽长饮版",
      creator: "Italian Aperitivo",
      source_name: "Difford's Guide",
      method: "build",
      glass: "highball",
      ice: "cubes",
      garnish_zh: "鲜橙片与柠檬皮",
      steps_zh: [
        "在冰镇高球杯中填满冰块，倒入金巴利与甜味美思。",
        "补满冰镇苏打水，用吧勺轻提搅拌 2 下，插上鲜橙片并喷柠檬皮油。",
      ],
      ingredients: [
        { id: "campari", amount: 45 },
        { id: "sweet-vermouth", amount: 45 },
        { id: "soda-water", amount: 90, unit: "top" },
      ],
    },
  ],
  boulevardier: [
    {
      suffix: "spirit-forward-211",
      recipe_name: "烈酒主导 2:1:1 版（黑麦威士忌）",
      creator: "Modern Craft Standard",
      source_name: "Punch / Death & Co",
      method: "stir",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "新鲜橙皮喷油",
      steps_zh: [
        "将黑麦威士忌、金巴利与甜味美思倒入加满冰块的调酒杯中。",
        "平稳搅拌 25 秒至稀释适度、辛香与苦甜圆润融合。",
        "滤入装有大冰块的古典杯，以橙皮喷香装饰。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 45, note: "黑麦比波本更干爽辛辣" },
        { id: "campari", amount: 22.5 },
        { id: "sweet-vermouth", amount: 22.5 },
      ],
    },
  ],
  sazerac: [
    {
      suffix: "split-base-nola",
      recipe_name: "新奥尔良双基酒版（干邑 + 黑麦）",
      creator: "New Orleans Classic Revival",
      source_name: "Difford's Guide / Punch",
      method: "stir",
      glass: "rocks",
      ice: "neat",
      garnish_zh: "黄柠檬皮喷油（喷完可弃皮）",
      steps_zh: [
        "用少量苦艾酒润洗冰镇古典杯内壁后倒掉多余酒液。",
        "调酒杯中加冰，倒入黑麦威士忌、干邑、浓糖浆、裴肖氏苦精与安格仕苦精，搅拌 25 秒。",
        "滤冰倒入润洗好的纯饮古典杯，喷柠檬皮油即可。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 30 },
        { id: "cognac", amount: 30, note: "致敬 1850 年代干邑原版" },
        { id: "demerara-syrup", amount: 7.5 },
        { id: "peychauds-bitters", amount: 3, unit: "dash" },
        { id: "angostura-bitters", amount: 1, unit: "dash" },
        { id: "absinthe", amount: 5, note: "润杯用" },
      ],
    },
  ],
  gimlet: [
    {
      suffix: "cordial-classic",
      recipe_name: "青柠甘露经典原版（搅拌/摇和均可）",
      creator: "Royal Navy Classic",
      source_name: "Savoy / Difford's Guide",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "青柠皮喷油",
      steps_zh: [
        "在调酒杯中加满冰块，倒入伦敦干金与青柠甘露（Lime Cordial）。",
        "平稳搅拌 20 秒至清澈冰凉，滤入冰镇尼克诺拉杯中。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 60 },
        { id: "lime-cordial", amount: 22.5, note: "可用自制青柠油糖浆" },
      ],
    },
  ],
  "tom-collins": [
    {
      suffix: "old-tom-original",
      recipe_name: "老汤姆金酒古典版",
      creator: "Jerry Thomas (1876)",
      source_name: "How to Mix Drinks / Difford's",
      method: "shake",
      glass: "collins",
      ice: "cubes",
      garnish_zh: "柠檬片与酒渍樱桃",
      steps_zh: [
        "将金酒、鲜榨柠檬汁与简易糖浆摇和 8 秒。",
        "滤入装满冰块的柯林斯杯，补满苏打水并轻提混合。",
      ],
      ingredients: [
        { id: "gin", amount: 60, note: "推荐老汤姆金酒" },
        { id: "lemon-juice", amount: 25, note: "鲜榨" },
        { id: "simple-syrup", amount: 15 },
        { id: "soda-water", amount: 75, unit: "top" },
      ],
    },
  ],
  "french-75": [
    {
      suffix: "cognac-original",
      recipe_name: "干邑白兰地法式原版",
      creator: "New Orleans / Arnaud's French 75 Bar",
      source_name: "Punch / Liquor.com",
      method: "shake",
      glass: "flute",
      ice: "neat",
      garnish_zh: "长条黄柠檬皮螺旋",
      steps_zh: [
        "将干邑、鲜榨柠檬汁与简易糖浆加冰摇和 10 秒。",
        "双重滤入冰镇笛形香槟杯，缓缓补满冰镇干型香槟或起泡酒。",
      ],
      ingredients: [
        { id: "cognac", amount: 30, note: "口感比金酒版更圆润醇厚" },
        { id: "lemon-juice", amount: 15, note: "鲜榨" },
        { id: "simple-syrup", amount: 15 },
        { id: "champagne", amount: 90, unit: "top" },
      ],
    },
  ],
  aviation: [
    {
      suffix: "savoy-no-violet",
      recipe_name: "1930 Savoy 干爽版（无紫罗兰利口酒）",
      creator: "Harry Craddock (1930)",
      source_name: "The Savoy Cocktail Book",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "马拉斯奇诺酒渍樱桃",
      steps_zh: [
        "在摇酒壶中倒入伦敦干金、黑樱桃利口酒与鲜榨柠檬汁。",
        "加满冰块大力摇和 12 秒，双重滤冰倒入冰镇碟形香槟杯中。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 60 },
        { id: "maraschino-liqueur", amount: 15 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
      ],
    },
  ],
  "corpse-reviver-2": [
    {
      suffix: "cocchi-americano",
      recipe_name: "科奇开胃酒微苦升级版",
      creator: "Modern Craft Standard",
      source_name: "Difford's Guide / Punch",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "橙皮喷香",
      steps_zh: [
        "用苦艾酒润洗冰镇碟形杯内壁。",
        "将伦敦干金、君度、科奇美式开胃酒与鲜榨柠檬汁等比摇和 12 秒。",
        "双重滤入杯中，橙皮喷香。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 22.5 },
        { id: "cointreau", amount: 22.5 },
        { id: "cocchi-aperitivo-americano", amount: 22.5, note: "更接近当年 Kina Lillet 的金鸡纳苦韵" },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "absinthe", amount: 2, unit: "dash", note: "润杯或直接入壶" },
      ],
    },
  ],
  "paper-plane": [
    {
      suffix: "high-proof-bourbon",
      recipe_name: "高酒精度波本加强版（50% ABV 基酒）",
      creator: "Sam Ross (Modern Bar Spec)",
      source_name: "Kindred Cocktails",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "迷你折纸飞机或橙皮",
      steps_zh: [
        "选用 50% Bottled-in-Bond 波本威士忌，与阿佩罗、诺尼诺阿马罗、鲜榨柠檬汁按 25ml 等比入壶。",
        "加满冰块大力摇和 12 秒，双重滤冰倒入冰镇杯中。",
      ],
      ingredients: [
        { id: "bourbon", amount: 25, note: "推荐 50% 酒精度波本以撑起骨架" },
        { id: "aperol", amount: 25 },
        { id: "amaro-nonino", amount: 25 },
        { id: "lemon-juice", amount: 25, note: "鲜榨" },
      ],
    },
  ],
  "gold-rush": [
    {
      suffix: "diffords-balanced",
      recipe_name: "微酸干爽版（降甜比例）",
      creator: "Milk & Honey Spec",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "黄柠檬皮",
      steps_zh: [
        "将波本威士忌、鲜榨柠檬汁与 2:1 蜂蜜糖浆倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，滤冰倒入装有大冰块的古典杯中。",
      ],
      ingredients: [
        { id: "bourbon", amount: 60 },
        { id: "lemon-juice", amount: 25, note: "鲜榨" },
        { id: "honey-syrup", amount: 20, note: "2:1 蜂蜜糖浆" },
      ],
    },
  ],
  "bees-knees": [
    {
      suffix: "orange-twist",
      recipe_name: "甜橙蜂蜜柔香版",
      creator: "Difford's Guide Spec",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "黄柠檬皮卷",
      steps_zh: [
        "在摇酒壶中倒入金酒、鲜榨柠檬汁、少量鲜橙汁与蜂蜜糖浆。",
        "加满冰块用力摇和 12 秒，双重滤冰倒入冰镇碟形杯中。",
      ],
      ingredients: [
        { id: "gin", amount: 52.5 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "orange-juice", amount: 15, note: "柔和酸度" },
        { id: "honey-syrup", amount: 15, note: "2:1 蜂蜜糖浆" },
      ],
    },
  ],
  cosmopolitan: [
    {
      suffix: "toby-cecchini",
      recipe_name: "Toby Cecchini 1988 经典原版",
      creator: "Toby Cecchini (The Odeon, 1988)",
      source_name: "Punch / Liquor.com",
      method: "shake",
      glass: "martini",
      ice: "neat",
      garnish_zh: "炙烤橙皮喷油",
      steps_zh: [
        "将伏特加、君度、蔓越莓汁与鲜榨青柠汁倒入摇酒壶。",
        "加满冰块大力摇和 12 秒，双重滤冰倒入冰镇马天尼杯，以橙皮喷香。",
      ],
      ingredients: [
        { id: "vodka", amount: 45, note: "推荐柑橘风味伏特加" },
        { id: "cointreau", amount: 22.5 },
        { id: "cranberry-juice", amount: 30 },
        { id: "lime-juice", amount: 15, note: "鲜榨" },
      ],
    },
  ],
  "dark-n-stormy": [
    {
      suffix: "lime-bitters",
      recipe_name: "青柠苦精平衡版（居家推荐）",
      creator: "Modern Craft Bartending",
      source_name: "Difford's Guide",
      method: "build",
      glass: "highball",
      ice: "cubes",
      garnish_zh: "青柠角",
      steps_zh: [
        "高球杯装满冰块，先倒入鲜榨青柠汁与冰镇姜汁啤酒。",
        "沿吧勺将黑朗姆酒缓缓漂浮在顶层，再滴入 2 滴安格仕苦精。",
      ],
      ingredients: [
        { id: "dark-rum", amount: 60, note: "推荐 Goslings 黑朗姆" },
        { id: "ginger-beer", amount: 100, unit: "top" },
        { id: "lime-juice", amount: 15, note: "平衡姜啤甜度" },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  "jungle-bird": [
    {
      suffix: "giuseppe-gonzalez",
      recipe_name: "Giuseppe Gonzalez 现代精调版（减菠萝汁）",
      creator: "Giuseppe Gonzalez (PKNY)",
      source_name: "Punch / Smuggler's Cove",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "菠萝叶与菠萝角",
      steps_zh: [
        "将黑朗姆、金巴利、菠萝汁、鲜榨青柠汁与红糖浆倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，滤入装有大冰块或碎冰的古典杯中。",
      ],
      ingredients: [
        { id: "dark-rum", amount: 45, note: "推荐黑朗姆或牙买加朗姆" },
        { id: "campari", amount: 22.5 },
        { id: "pineapple-juice", amount: 45, note: "减少菠萝汁比例令苦甜更聚焦" },
        { id: "lime-juice", amount: 15, note: "鲜榨" },
        { id: "demerara-syrup", amount: 15 },
      ],
    },
  ],
  "clover-club": [
    {
      suffix: "dry-vermouth-julie",
      recipe_name: "Julie Reiner 干味美思平衡版",
      creator: "Julie Reiner (Clover Club Brooklyn)",
      source_name: "Punch / Liquor.com",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "三颗串联新鲜覆盆子",
      steps_zh: [
        "先不加冰将伦敦干金、干味美思、柠檬汁、覆盆子糖浆与蛋白干摇 10 秒打出绵密泡沫。",
        "再加满冰块用力湿摇 12 秒，双重滤冰倒入冰镇碟形杯。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 45 },
        { id: "dry-vermouth", amount: 15, note: "收干甜度、提升草本复杂度" },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "raspberry-syrup", amount: 15 },
        { id: "egg-white", amount: 15 },
      ],
    },
  ],
  "amaretto-sour": [
    {
      suffix: "morgenthaler",
      recipe_name: "Jeffrey Morgenthaler 波本加强版（封神配方）",
      creator: "Jeffrey Morgenthaler (2012)",
      source_name: "Punch / Liquor.com",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "黄柠檬皮与两颗酒渍樱桃",
      steps_zh: [
        "将杏仁利口酒、高酒精度波本、鲜榨柠檬汁、浓糖浆与蛋白先干摇 8 秒。",
        "加满冰块大力湿摇 12 秒，滤冰倒入装有大冰块的古典杯中。",
      ],
      ingredients: [
        { id: "amaretto", amount: 45 },
        { id: "bourbon", amount: 22.5, note: "推荐 50% 以上高酒精度波本" },
        { id: "lemon-juice", amount: 30, note: "鲜榨" },
        { id: "simple-syrup", amount: 5, note: "2:1 浓糖浆最佳" },
        { id: "egg-white", amount: 15 },
      ],
    },
  ],
  "mint-julep": [
    {
      suffix: "demerara-highproof",
      recipe_name: "肯塔基德比高酒精度版",
      creator: "Chris Morris / Kentucky Derby",
      source_name: "Difford's Guide",
      method: "build",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "大束新鲜薄荷枝",
      steps_zh: [
        "在朱莉普杯底放入 8 片薄荷叶与红糖浆，用捣棒极轻按压 2 下释放香气（勿捣烂）。",
        "装满碎冰至杯口，倒入波本威士忌并搅拌至杯壁结霜。",
        "再堆起高高的碎冰穹顶，插入一大束拍香薄荷枝。",
      ],
      ingredients: [
        { id: "bourbon", amount: 65, note: "50% ABV 波本抗融水能力更强" },
        { id: "demerara-syrup", amount: 12.5 },
        { id: "mint-leaves", amount: 10, unit: "piece" },
      ],
    },
  ],
  "white-russian": [
    {
      suffix: "equal-rich",
      recipe_name: "浓香甜点版（2:1:1）",
      creator: "Modern Home Bar",
      source_name: "Difford's Guide",
      method: "build",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "现磨肉豆蔻或咖啡豆",
      steps_zh: [
        "在装有大冰块的古典杯中倒入伏特加与咖啡利口酒并轻搅冰镇。",
        "将淡奶油轻轻晃动至微稠，沿吧勺背面缓缓漂浮在酒液表面。",
      ],
      ingredients: [
        { id: "vodka", amount: 50 },
        { id: "coffee-liqueur", amount: 25 },
        { id: "heavy-cream", amount: 25, note: "微打发漂浮" },
      ],
    },
  ],
  "vieux-carre": [
    {
      suffix: "diffords-modern",
      recipe_name: "现代平衡版（减甜味美思）",
      creator: "Difford's Guide Spec",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "黄柠檬皮喷油与樱桃",
      steps_zh: [
        "在调酒杯中加满冰块，倒入黑麦威士忌、干邑、甜味美思、廊酒与两种苦精。",
        "平稳搅拌 25 秒，滤入装有大冰块的古典杯中。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 30 },
        { id: "cognac", amount: 30 },
        { id: "sweet-vermouth", amount: 22.5, note: "略微减量更突出双烈酒骨架" },
        { id: "benedictine", amount: 7.5 },
        { id: "peychauds-bitters", amount: 2, unit: "dash" },
        { id: "angostura-bitters", amount: 1, unit: "dash" },
      ],
    },
  ],
  "pisco-sour": [
    {
      suffix: "peruvian-311",
      recipe_name: "秘鲁传统 3:1:1 烈度版",
      creator: "Peruvian Classic Spec",
      source_name: "Liquor.com / Punch",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "泡沫表面点 3 滴安格仕苦精拉花",
      steps_zh: [
        "将皮斯科、鲜榨青柠汁、简易糖浆与蛋白先干摇 10 秒。",
        "加满冰块大力湿摇 12 秒，双重滤入冰镇杯中，在泡沫表面滴苦精。",
      ],
      ingredients: [
        { id: "pisco", amount: 60 },
        { id: "lime-juice", amount: 20, note: "鲜榨" },
        { id: "simple-syrup", amount: 20 },
        { id: "egg-white", amount: 15 },
        { id: "angostura-bitters", amount: 3, unit: "dash", note: "滴在泡沫顶层" },
      ],
    },
  ],
  "hemingway-special": [
    {
      suffix: "floridita-dry",
      recipe_name: "佛罗里达酒吧干爽高酒精度版",
      creator: "Constantino Ribalaigua (El Floridita)",
      source_name: "Difford's Guide / Punch",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "青柠轮",
      steps_zh: [
        "将白朗姆、西柚汁、鲜榨青柠汁与黑樱桃利口酒倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，双重滤入冰镇碟形杯中。",
      ],
      ingredients: [
        { id: "white-rum", amount: 60 },
        { id: "grapefruit-juice", amount: 22.5, note: "鲜榨红西柚" },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
        { id: "maraschino-liqueur", amount: 15 },
      ],
    },
  ],
  martinez: [
    {
      suffix: "jerry-thomas-1887",
      recipe_name: "现代烈酒骨架版（2:1 偏干）",
      creator: "Modern Craft Revival",
      source_name: "Punch / Difford's Guide",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "橙皮喷油",
      steps_zh: [
        "在调酒杯中加满冰块，倒入金酒、甜味美思、黑樱桃利口酒与橙味苦精。",
        "平稳搅拌 25 秒，滤入冰镇尼克诺拉杯中，以橙皮喷香。",
      ],
      ingredients: [
        { id: "gin", amount: 60, note: "推荐老汤姆金酒" },
        { id: "sweet-vermouth", amount: 30 },
        { id: "maraschino-liqueur", amount: 7.5 },
        { id: "orange-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  "naked-and-famous": [
    {
      suffix: "smoky-forward",
      recipe_name: "烟熏加强版（梅斯卡尔加量）",
      creator: "Modern Mezcal Spec",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "青柠皮",
      steps_zh: [
        "将梅斯卡尔、黄查特酒、阿佩罗与鲜榨青柠汁倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，双重滤入冰镇碟形杯。",
      ],
      ingredients: [
        { id: "mezcal", amount: 30, note: "提高烟熏基酒占比" },
        { id: "yellow-chartreuse", amount: 22.5 },
        { id: "aperol", amount: 22.5 },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
      ],
    },
  ],
  "oaxaca-old-fashioned": [
    {
      suffix: "high-smoke",
      recipe_name: "重烟熏 1:1 双基酒版",
      creator: "Phil Ward (Variation)",
      source_name: "Punch",
      method: "stir",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "炙烤橙皮喷油",
      steps_zh: [
        "在调酒杯中加冰，倒入等比微陈龙舌兰与梅斯卡尔、龙舌兰糖浆和苦精。",
        "平稳搅拌 20 秒，滤入装有大冰块的古典杯，炙烤橙皮喷油装饰。",
      ],
      ingredients: [
        { id: "tequila-reposado", amount: 30 },
        { id: "mezcal", amount: 30, note: "1:1 比例烟熏感更强烈" },
        { id: "agave-syrup", amount: 7.5 },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  painkiller: [
    {
      suffix: "no-4-strong",
      recipe_name: "止痛药 No.4 浓烈版（90ml 朗姆）",
      creator: "Soggy Dollar Bar (BVI)",
      source_name: "Pusser's Official Spec",
      method: "shake",
      glass: "tiki",
      ice: "crushed",
      garnish_zh: "现磨肉豆蔻粉与菠萝角",
      steps_zh: [
        "将黑朗姆、菠萝汁、橙汁与甜椰浆加入摇酒壶，加满冰块用力摇和 12 秒。",
        "倒入装满碎冰的提基杯中，顶部撒上厚实一层现磨肉豆蔻粉。",
      ],
      ingredients: [
        { id: "dark-rum", amount: 90, note: "高配 3 oz 浓烈版" },
        { id: "pineapple-juice", amount: 90 },
        { id: "orange-juice", amount: 30 },
        { id: "cream-of-coconut", amount: 30 },
      ],
    },
  ],
  caipirinha: [
    {
      suffix: "syrup-smooth",
      recipe_name: "浓糖浆顺滑版（免颗粒感）",
      creator: "Modern Bar Spec",
      source_name: "Difford's Guide",
      method: "build",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "青柠角",
      steps_zh: [
        "将半颗去白芯青柠切块放杯底，加入浓糖浆轻捣出汁（避免捣破外皮出苦味）。",
        "倒入卡沙萨，装满碎冰充分翻拌均匀即可。",
      ],
      ingredients: [
        { id: "cachaca", amount: 60 },
        { id: "lime-juice", amount: 25, note: "约半颗鲜青柠捣压" },
        { id: "simple-syrup", amount: 15, note: "2:1 糖浆更易溶解" },
      ],
    },
  ],
  "dirty-martini": [
    {
      suffix: "extra-dirty-gin",
      recipe_name: "伦敦干金重盐咸鲜版",
      creator: "Classic Steakhouse Spec",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "martini",
      ice: "neat",
      garnish_zh: "两颗串联青橄榄",
      steps_zh: [
        "调酒杯中加满冰块，倒入伦敦干金、极少量干味美思与橄榄卤水。",
        "平稳搅拌 25 秒至极度冰冽，滤入冰镇马天尼杯中。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 60 },
        { id: "dry-vermouth", amount: 7.5 },
        { id: "olive-brine", amount: 15, note: "盐度鲜明" },
      ],
    },
  ],
  "gin-fizz": [
    {
      suffix: "silver-fizz",
      recipe_name: "银菲士（加蛋白绵密泡沫版）",
      creator: "1880s American Bar Classic",
      source_name: "Savoy Cocktail Book",
      method: "shake",
      glass: "highball",
      ice: "neat",
      garnish_zh: "黄柠檬皮",
      steps_zh: [
        "将金酒、鲜榨柠檬汁、简易糖浆与蛋白先干摇 10 秒。",
        "加满冰块大力湿摇 12 秒，滤入冰镇高球杯（不加冰），沿杯壁慢注苏打水升起泡沫顶。",
      ],
      ingredients: [
        { id: "gin", amount: 50 },
        { id: "lemon-juice", amount: 25, note: "鲜榨" },
        { id: "simple-syrup", amount: 20 },
        { id: "egg-white", amount: 15 },
        { id: "soda-water", amount: 60, unit: "top" },
      ],
    },
  ],
  "gin-basil-smash": [
    {
      suffix: "jorg-meyer",
      recipe_name: "Jörg Meyer 汉堡原版（高浓度罗勒）",
      creator: "Jörg Meyer (Le Lion, 2008)",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "rocks",
      ice: "cubes",
      garnish_zh: "新鲜罗勒顶叶",
      steps_zh: [
        "在摇酒壶底部放入约 12 片带嫩茎的新鲜甜罗勒与柠檬汁，轻柔捣压释放翠绿汁液。",
        "倒入伦敦干金与浓糖浆，加满硬冰大力摇和 12 秒。",
        "用细滤网双重滤入装满冰块的古典杯中，酒液呈鲜亮翡翠绿。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 60 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "simple-syrup", amount: 15, note: "2:1 糖浆" },
        { id: "basil", amount: 12, unit: "piece", note: "大量新鲜甜罗勒" },
      ],
    },
  ],
  "new-york-sour": [
    {
      suffix: "rye-eggwhite",
      recipe_name: "黑麦蛋白分层版（酒体更挺）",
      creator: "Modern Craft Standard",
      source_name: "Punch / Liquor.com",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "红酒漂浮分层",
      steps_zh: [
        "将黑麦威士忌、柠檬汁、糖浆与蛋白干摇后湿摇 12 秒，滤入装有大冰块的古典杯。",
        "待泡沫稳定后，将干红葡萄酒沿吧勺背面缓缓注入泡沫下方形成漂亮红白分层。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 60 },
        { id: "lemon-juice", amount: 25, note: "鲜榨" },
        { id: "simple-syrup", amount: 20 },
        { id: "egg-white", amount: 15 },
        { id: "red-wine", amount: 15, note: "推荐设拉子或马尔贝克干红漂浮" },
      ],
    },
  ],
  "rusty-nail": [
    {
      suffix: "diffords-dry",
      recipe_name: "现代干爽版（3:1 降甜）",
      creator: "Difford's Guide Spec",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "黄柠檬皮喷油",
      steps_zh: [
        "在装有大冰块的古典杯中倒入调和苏威与杜林标，搅拌 15 秒。",
        "喷入黄柠檬皮油平衡蜂蜜甜度。",
      ],
      ingredients: [
        { id: "blended-scotch", amount: 60 },
        { id: "drambuie", amount: 20, note: "3:1 比例更干爽耐喝" },
      ],
    },
  ],
  "hanky-panky": [
    {
      suffix: "ada-coleman-21",
      recipe_name: "Ada Coleman 萨沃伊 2:1 加强版",
      creator: "Ada Coleman (Savoy American Bar)",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "橙皮喷油",
      steps_zh: [
        "调酒杯中加满冰块，倒入伦敦干金、甜味美思与菲奈特布兰卡。",
        "平稳搅拌 25 秒，滤入冰镇尼克诺拉杯中，以橙皮喷香。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 45 },
        { id: "sweet-vermouth", amount: 45 },
        { id: "fernet-branca", amount: 7.5, note: "1.5 吧勺更突出薄荷草药收尾" },
      ],
    },
  ],
  "el-presidente": [
    {
      suffix: "bianco-classic",
      recipe_name: "哈瓦那白味美思正宗版",
      creator: "Constantino Ribalaigua / David Wondrich",
      source_name: "Punch / Imbibe",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "橙皮喷油与酒渍樱桃",
      steps_zh: [
        "调酒杯中加满冰块，倒入陈年白朗姆、白味美思、橙皮库拉索与红石榴糖浆。",
        "平稳搅拌 25 秒至丝滑冰凉，滤入冰镇尼克诺拉杯中。",
      ],
      ingredients: [
        { id: "aged-rum", amount: 45, note: "推荐古巴或波多黎各干型朗姆" },
        { id: "vermouth-bianco", amount: 22.5, note: "白味美思比干味美思更接近历史原味" },
        { id: "orange-curacao", amount: 7.5 },
        { id: "grenadine", amount: 5, note: "1 吧勺自制红石榴糖浆" },
      ],
    },
  ],
  "trinidad-sour": [
    {
      suffix: "balanced-split",
      recipe_name: "柔和平衡入门版（苦精与黑麦 1:1）",
      creator: "Modern Home Bar Adaptation",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "极薄柠檬皮",
      steps_zh: [
        "将等量安格仕苦精与黑麦威士忌，搭配杏仁糖浆与鲜榨柠檬汁倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，双重滤入冰镇碟形杯中（香料感柔和更易入口）。",
      ],
      ingredients: [
        { id: "angostura-bitters", amount: 30, note: "降低苦精比例更省料易入口" },
        { id: "rye-whiskey", amount: 30 },
        { id: "orgeat", amount: 25 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
      ],
    },
  ],
  "industry-sour": [
    {
      suffix: "equal-parts",
      recipe_name: "芝加哥 1:1:1:1 等比原版",
      creator: "Ted Kilgore (Taste, 2011)",
      source_name: "Punch / Kindred Cocktails",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "青柠轮",
      steps_zh: [
        "将菲奈特布兰卡、绿查特酒、鲜榨青柠汁与简易糖浆按 22.5ml 等比入壶。",
        "加满冰块大力摇和 12 秒，双重滤入冰镇杯中。",
      ],
      ingredients: [
        { id: "fernet-branca", amount: 22.5 },
        { id: "green-chartreuse", amount: 22.5 },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
        { id: "simple-syrup", amount: 22.5 },
      ],
    },
  ],
  "bitter-giuseppe": [
    {
      suffix: "lighter-aperitivo",
      recipe_name: "轻盈微酸餐前版（3:2 比例）",
      creator: "Modern Aperitivo Adaptation",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "黄柠檬皮喷油",
      steps_zh: [
        "在调酒杯中加满冰块，倒入奇娜朝鲜蓟苦酒、甜味美思、鲜榨柠檬汁与橙味苦精。",
        "平稳搅拌 20 秒，滤入装有大冰块的古典杯，以柠檬皮喷香。",
      ],
      ingredients: [
        { id: "cynar", amount: 45 },
        { id: "sweet-vermouth", amount: 30 },
        { id: "lemon-juice", amount: 15, note: "酸度更明亮轻快" },
        { id: "orange-bitters", amount: 4, unit: "dash" },
      ],
    },
  ],
  "breakfast-martini": [
    {
      suffix: "salvatore-original",
      recipe_name: "Salvatore Calabrese 伦敦原版",
      creator: "Salvatore Calabrese (The Lanesborough, 1996)",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "橙皮喷油或小片烤吐司角",
      steps_zh: [
        "先将伦敦干金与苦橙果酱在摇酒壶中用吧勺搅匀溶解。",
        "再倒入君度与鲜榨柠檬汁，加满冰块大力摇和 12 秒，双重细滤倒入冰镇杯。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 50 },
        { id: "cointreau", amount: 15 },
        { id: "lemon-juice", amount: 15, note: "鲜榨" },
        { id: "marmalade", amount: 1, unit: "barspoon", note: "带皮苦橙果酱" },
      ],
    },
  ],
  "kingstone-negroni": [
    {
      suffix: "rum-forward-211",
      recipe_name: "朗姆骨架加强版（2:1:1）",
      creator: "Modern Craft Adaptation",
      source_name: "Punch / Death & Co",
      method: "stir",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "鲜橙皮喷油",
      steps_zh: [
        "将高酯牙买加朗姆、金巴利与甜味美思按 2:1:1 倒入调酒杯。",
        "加满冰块平稳搅拌 25 秒，滤入装有大冰块的古典杯中。",
      ],
      ingredients: [
        { id: "jamaican-rum", amount: 45, note: "Smith & Cross 57% 最佳" },
        { id: "campari", amount: 22.5 },
        { id: "sweet-vermouth", amount: 22.5, note: "Carpano Antica 最佳" },
      ],
    },
  ],
  "the-greenpoint": [
    {
      suffix: "drier-rye",
      recipe_name: "干爽微甜改良版（减黄查特）",
      creator: "Modern Craft Adaptation",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "黄柠檬皮喷油",
      steps_zh: [
        "在调酒杯中加满冰块，倒入黑麦威士忌、甜味美思、少量黄查特酒与两种苦精。",
        "平稳搅拌 25 秒，滤入冰镇尼克诺拉杯中，以柠檬皮喷香。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 60 },
        { id: "sweet-vermouth", amount: 22.5 },
        { id: "yellow-chartreuse", amount: 7.5, note: "减半甜度更突出黑麦辛香" },
        { id: "angostura-bitters", amount: 1, unit: "dash" },
        { id: "orange-bitters", amount: 1, unit: "dash" },
      ],
    },
  ],
  "army-navy": [
    {
      suffix: "emburys-ratio",
      recipe_name: "David Embury 干爽高酒感版",
      creator: "David Embury (The Fine Art of Mixing Drinks)",
      source_name: "Punch / Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "黄柠檬皮喷油",
      steps_zh: [
        "将伦敦干金、鲜榨柠檬汁、杏仁糖浆与安格仕苦精倒入摇酒壶。",
        "加满冰块大力摇和 12 秒，双重滤冰倒入冰镇杯中。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 60 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "orgeat", amount: 15, note: "比标准版略减糖更突出杜松子" },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  "hot-toddy": [
    {
      suffix: "scotch-spiced",
      recipe_name: "苏威肉桂蜂蜜热托迪",
      creator: "Scottish Winter Classic",
      source_name: "Difford's Guide / Liquor.com",
      method: "build",
      glass: "rocks",
      ice: "neat",
      garnish_zh: "插丁香的柠檬片与肉桂棒",
      steps_zh: [
        "先用沸水温热耐热玻璃杯并倒掉水。",
        "倒入调和苏格兰威士忌、鲜榨柠檬汁与蜂蜜糖浆，补入 90ml 热水搅匀，放入肉桂棒与柠檬片。",
      ],
      ingredients: [
        { id: "blended-scotch", amount: 50 },
        { id: "lemon-juice", amount: 15, note: "鲜榨" },
        { id: "honey-syrup", amount: 20, note: "2:1 蜂蜜糖浆" },
        { id: "water", amount: 90, note: "约 85°C 热水" },
      ],
    },
  ],
  "dons-mai-tai": [
    {
      suffix: "trader-vic-compare",
      recipe_name: "1944 经典极简对照版（无西柚苦精）",
      creator: "Trader Vic (1944 Comparison)",
      source_name: "Smuggler's Cove",
      method: "shake",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "薄荷枝与青柠壳",
      steps_zh: [
        "将牙买加陈年朗姆、橙皮库拉索、青柠汁与杏仁糖浆加碎冰大力摇和 10 秒。",
        "直接倒入古典杯并补满碎冰，以薄荷枝装饰。",
      ],
      ingredients: [
        { id: "jamaican-rum", amount: 60 },
        { id: "orange-curacao", amount: 15 },
        { id: "lime-juice", amount: 22.5 },
        { id: "orgeat", amount: 15 },
      ],
    },
  ],
  grog: [
    {
      suffix: "navy-grog-donn",
      recipe_name: "Donn Beach 提基海军格罗格（三朗姆 + 西柚）",
      creator: "Donn Beach (1941)",
      source_name: "Smuggler's Cove",
      method: "shake",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "薄荷枝",
      steps_zh: [
        "将白朗姆、陈年朗姆、德梅拉拉朗姆、青柠汁、西柚汁与蜂蜜糖浆加碎冰大力摇和 10 秒。",
        "倒入装满碎冰的古典杯中，以薄荷枝装饰。",
      ],
      ingredients: [
        { id: "white-rum", amount: 22.5 },
        { id: "aged-rum", amount: 22.5 },
        { id: "demerara-rum", amount: 22.5 },
        { id: "lime-juice", amount: 22.5 },
        { id: "grapefruit-juice", amount: 22.5 },
        { id: "honey-syrup", amount: 22.5 },
      ],
    },
  ],
  "sakura-martini": [
    {
      suffix: "japanese-bar-dry",
      recipe_name: "东京吧台极干清酒版（3:1）",
      creator: "Kenta Goto (Bar Goto NYC)",
      source_name: "Punch / Bar Goto",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "一朵洗去多余盐分的盐渍樱花",
      steps_zh: [
        "将盐渍樱花提前用冷水轻漂 30 秒去多余咸味。",
        "在调酒杯中加满冰块，倒入纯米清酒、伦敦干金与极少量黑樱桃利口酒，搅拌 20 秒。",
        "滤入冰镇尼克诺拉杯，轻放盐渍樱花漂浮。",
      ],
      ingredients: [
        { id: "sake", amount: 60, note: "推荐冷饮纯米大吟酿" },
        { id: "london-dry-gin", amount: 22.5 },
        { id: "maraschino-liqueur", amount: 5, note: "仅 1 吧勺提花果香" },
      ],
    },
  ],
  "whisky-highball": [
    {
      suffix: "japanese-1to3",
      recipe_name: "日式吧台 1:3 冰柱无搅版",
      creator: "Japanese Cocktail Tradition",
      source_name: "Punch / Japanese Bar Craft",
      method: "build",
      glass: "highball",
      ice: "cubes",
      garnish_zh: "黄柠檬皮轻挤喷香（不入杯）",
      steps_zh: [
        "将高球杯与威士忌提前冷冻或充分冰镇，放入一整根冰柱（或大块硬冰）。",
        "倒入威士忌，用吧勺旋转冰块 13 圈给酒液降温，随后沿杯壁极缓倒入极冰强气泡苏打水。",
        "仅用吧勺竖直向上轻提冰块 1 次即可，切勿搅散二氧化碳。",
      ],
      ingredients: [
        { id: "whiskey", amount: 45, note: "推荐日威或轻盈调和苏威" },
        { id: "soda-water", amount: 135, note: "1:3 黄金比例、极冰强气泡" },
      ],
    },
  ],
  "japanese-cocktail": [
    {
      suffix: "jerry-thomas-1862",
      recipe_name: "Jerry Thomas 1862 历史原版",
      creator: "Jerry Thomas (1862)",
      source_name: "How to Mix Drinks (1862)",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "黄柠檬皮喷油",
      steps_zh: [
        "在调酒杯中加满冰块，倒入干邑、杏仁糖浆与安格仕苦精。",
        "平稳搅拌 25 秒至坚果与橡木香完全融合，滤入冰镇尼克诺拉杯，喷柠檬皮油。",
      ],
      ingredients: [
        { id: "cognac", amount: 60 },
        { id: "orgeat", amount: 15 },
        { id: "angostura-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  carajillo: [
    {
      suffix: "shaken-mexico",
      recipe_name: "墨西哥城摇和起泡版（1:1）",
      creator: "Mexico City Modern Classic",
      source_name: "Imbibe / Liquor.com",
      method: "shake",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "三颗烘焙咖啡豆",
      steps_zh: [
        "将现萃冷却的意式浓缩咖啡与 43 号利口酒按等比倒入摇酒壶。",
        "加满冰块用力摇和 12 秒打出厚实金色泡沫，滤入装有大冰块的古典杯中。",
      ],
      ingredients: [
        { id: "licor-43", amount: 45 },
        { id: "espresso", amount: 45, note: "现萃意式浓缩" },
      ],
    },
  ],
  bijou: [
    {
      suffix: "modern-211",
      recipe_name: "Dale DeGroff 现代平衡版（降甜）",
      creator: "Dale DeGroff",
      source_name: "Difford's Guide / Punch",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "柠檬皮与酒渍樱桃",
      steps_zh: [
        "将伦敦干金、甜味美思、绿查特酒与橙味苦精倒入加冰调酒杯。",
        "平稳搅拌 25 秒，滤入冰镇尼克诺拉杯中，以柠檬皮喷油。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 45, note: "比 1:1:1 原版更平衡不腻" },
        { id: "sweet-vermouth", amount: 22.5 },
        { id: "green-chartreuse", amount: 22.5 },
        { id: "orange-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  "negroni-sbagliato": [
    {
      suffix: "bar-basso",
      recipe_name: "米兰 Bar Basso 经典等比版",
      creator: "Mirko Stocchetto (Bar Basso, 1972)",
      source_name: "Punch / Difford's Guide",
      method: "build",
      glass: "rocks",
      ice: "large-cube",
      garnish_zh: "大块鲜橙片",
      steps_zh: [
        "在古典杯中放入大冰块，倒入金巴利与甜味美思。",
        "缓缓补入冰镇普罗塞克起泡酒，轻提 1 下混合，放上鲜橙片。",
      ],
      ingredients: [
        { id: "campari", amount: 30 },
        { id: "sweet-vermouth", amount: 30 },
        { id: "prosecco", amount: 45, note: "干型起泡酒" },
      ],
    },
  ],
  revolver: [
    {
      suffix: "rye-spicy",
      recipe_name: "黑麦辛香低甜版",
      creator: "Modern Craft Adaptation",
      source_name: "Punch / Imbibe",
      method: "stir",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "炙烤橙皮喷油",
      steps_zh: [
        "调酒杯中加满冰块，倒入黑麦威士忌、咖啡利口酒与橙味苦精。",
        "平稳搅拌 25 秒，滤入冰镇碟形杯，炙烤橙皮喷油。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 60, note: "黑麦辛香更好平衡咖啡甜感" },
        { id: "coffee-liqueur", amount: 15 },
        { id: "orange-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  "remember-the-maine": [
    {
      suffix: "charles-baker",
      recipe_name: "1939 Charles Baker 加强樱桃版",
      creator: "Charles H. Baker Jr. (1939)",
      source_name: "The Gentleman's Companion",
      method: "stir",
      glass: "nick-and-nora",
      ice: "neat",
      garnish_zh: "酒渍樱桃",
      steps_zh: [
        "用少量苦艾酒润洗冰镇尼克诺拉杯。",
        "调酒杯中加冰，将黑麦威士忌、甜味美思与希林樱桃白兰地搅拌 25 秒后滤入。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 60 },
        { id: "sweet-vermouth", amount: 22.5 },
        { id: "cherry-heering", amount: 15 },
        { id: "absinthe", amount: 2.5, note: "润杯用" },
      ],
    },
  ],
  "final-ward": [
    {
      suffix: "rye-forward",
      recipe_name: "黑麦骨架加强版（2:1:1:1）",
      creator: "Modern Craft Adaptation",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "柠檬皮",
      steps_zh: [
        "提高黑麦威士忌比例至 40ml，与绿查特酒、黑樱桃利口酒、鲜榨柠檬汁一同入壶。",
        "加满冰块大力摇和 12 秒，双重滤冰倒入冰镇杯中。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 40, note: "加倍黑麦骨架更干爽" },
        { id: "green-chartreuse", amount: 20 },
        { id: "maraschino-liqueur", amount: 20 },
        { id: "lemon-juice", amount: 20, note: "鲜榨" },
      ],
    },
  ],
  "division-bell": [
    {
      suffix: "smoky-heavy",
      recipe_name: "重烟熏加浓版（45ml 梅斯卡尔）",
      creator: "Modern Mezcal Adaptation",
      source_name: "Punch / Liquor.com",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "红西柚皮喷油",
      steps_zh: [
        "将梅斯卡尔加量至 45ml，与阿佩罗、黑樱桃利口酒及鲜榨青柠汁倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，双重滤冰倒入冰镇杯中，喷红西柚皮油。",
      ],
      ingredients: [
        { id: "mezcal", amount: 45, note: "烟熏与矿物质感更强劲" },
        { id: "aperol", amount: 22.5 },
        { id: "maraschino-liqueur", amount: 15 },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
      ],
    },
  ],
  southside: [
    {
      suffix: "southside-fizz",
      recipe_name: "南区菲士（加苏打气泡长饮版）",
      creator: "21 Club Variation",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "collins",
      ice: "cubes",
      garnish_zh: "新鲜薄荷枝",
      steps_zh: [
        "将伦敦干金、青柠汁、简易糖浆与 6 片薄荷叶加冰大力摇和 10 秒。",
        "双重滤入装满冰块的柯林斯杯，补满冰镇苏打水。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 50 },
        { id: "lime-juice", amount: 22.5, note: "鲜榨" },
        { id: "simple-syrup", amount: 15 },
        { id: "mint-leaves", amount: 6, unit: "piece" },
        { id: "soda-water", amount: 60, unit: "top" },
      ],
    },
  ],
  "between-the-sheets": [
    {
      suffix: "modern-balanced",
      recipe_name: "现代减酸圆润版",
      creator: "Difford's Guide Spec",
      source_name: "Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "橙皮喷油",
      steps_zh: [
        "将干邑、白朗姆、君度与鲜榨柠檬汁倒入摇酒壶，加满冰块大力摇和 12 秒。",
        "双重滤冰倒入冰镇碟形杯，以橙皮喷香。",
      ],
      ingredients: [
        { id: "cognac", amount: 30 },
        { id: "white-rum", amount: 30 },
        { id: "cointreau", amount: 20 },
        { id: "lemon-juice", amount: 15, note: "鲜榨" },
      ],
    },
  ],
  scofflaw: [
    {
      suffix: "harry-1924",
      recipe_name: "1924 巴黎哈里酒吧原版（干爽辛辣）",
      creator: "Harry's New York Bar (1924)",
      source_name: "Punch / Difford's Guide",
      method: "shake",
      glass: "coupe",
      ice: "neat",
      garnish_zh: "黄柠檬皮喷油",
      steps_zh: [
        "将黑麦威士忌、干味美思、鲜榨柠檬汁、自制红石榴糖浆与橙味苦精倒入摇酒壶。",
        "加满冰块用力摇和 12 秒，双重滤冰倒入冰镇杯中。",
      ],
      ingredients: [
        { id: "rye-whiskey", amount: 45 },
        { id: "dry-vermouth", amount: 30 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "grenadine", amount: 15, note: "真石榴糖浆" },
        { id: "orange-bitters", amount: 2, unit: "dash" },
      ],
    },
  ],
  saturn: [
    {
      suffix: "pop-galsini",
      recipe_name: "Popo Galsini 1967 冠军原版（摇和碎冰）",
      creator: "J. 'Popo' Galsini (1967)",
      source_name: "Smuggler's Cove",
      method: "shake",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "柠檬皮圈套樱桃（土星环造型）",
      steps_zh: [
        "将伦敦干金、鲜榨柠檬汁、百香果糖浆、杏仁糖浆与法勒南倒入摇酒壶。",
        "加足量碎冰大力摇和 10 秒，连冰带酒倒入古典杯并补满碎冰。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 37.5 },
        { id: "lemon-juice", amount: 22.5, note: "鲜榨" },
        { id: "passionfruit-syrup", amount: 15 },
        { id: "orgeat", amount: 7.5 },
        { id: "falernum", amount: 7.5 },
      ],
    },
  ],
  stinger: [
    {
      suffix: "modern-dry-31",
      recipe_name: "现代干爽 3:1 版（降甜薄荷）",
      creator: "Difford's Guide Spec",
      source_name: "Difford's Guide",
      method: "stir",
      glass: "rocks",
      ice: "crushed",
      garnish_zh: "薄荷顶枝",
      steps_zh: [
        "在调酒杯中加冰，倒入干邑与薄荷利口酒平稳搅拌 20 秒。",
        "滤入装满碎冰的古典杯中，插上薄荷顶枝。",
      ],
      ingredients: [
        { id: "cognac", amount: 60 },
        { id: "creme-de-menthe", amount: 20, note: "推荐透明白薄荷利口酒" },
      ],
    },
  ],
  "irish-coffee": [
    {
      suffix: "buena-vista",
      recipe_name: "旧金山 Buena Vista 经典原版",
      creator: "Joe Sheridan / Stanton Delaplane (1952)",
      source_name: "Punch / Buena Vista Cafe",
      method: "build",
      glass: "rocks",
      ice: "neat",
      garnish_zh: "顶层微打发冰镇淡奶油（不搅拌直接透过奶油饮用）",
      steps_zh: [
        "用沸水温热郁金香耐热玻璃杯后倒水。",
        "杯底加入红糖浆，注入滚烫美式黑咖啡搅匀，再倒入爱尔兰威士忌。",
        "将冰镇淡奶油在摇酒壶中轻摇 5 秒至微稠，沿吧勺背面缓缓漂浮在顶层。",
      ],
      ingredients: [
        { id: "irish-whiskey", amount: 45 },
        { id: "coffee", amount: 120, note: "滚烫深烘美式咖啡" },
        { id: "demerara-syrup", amount: 15 },
        { id: "heavy-cream", amount: 30, note: "冰镇微打发漂浮" },
      ],
    },
  ],
  "gin-rickey": [
    {
      suffix: "dc-classic",
      recipe_name: "华盛顿零糖极干原版",
      creator: "George Williamson (1883)",
      source_name: "Liquor.com",
      method: "build",
      glass: "highball",
      ice: "cubes",
      garnish_zh: "榨过的半颗青柠直接投入杯中",
      steps_zh: [
        "在高球杯中装满冰块，挤入半颗鲜青柠汁并将青柠壳直接丢入杯中。",
        "倒入伦敦干金，补满冰镇苏打水，轻提搅拌 2 下即可（完全不加糖）。",
      ],
      ingredients: [
        { id: "london-dry-gin", amount: 60 },
        { id: "lime-juice", amount: 20, note: "约半颗鲜青柠" },
        { id: "soda-water", amount: 100, unit: "top" },
      ],
    },
  ],
};

export const RECIPE_VARIANTS: Record<string, Recipe[]> = Object.fromEntries(
  Object.entries(RAW_VARIANTS).map(([cocktailId, defs]) => [
    cocktailId,
    defs.map((d) => buildVariant(cocktailId, d)),
  ])
);
