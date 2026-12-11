# 鸡尾酒网站数据来源与数据建设方案（V2.0）

## 1. 项目目标与核心原则

建立一个独立、可靠、具备中文专业度且可持续维护的鸡尾酒数据库，为网站提供：
- 鸡尾酒中英文名称、别名及所属风格流派
- 标准配方与多版本变体（支持 ml / oz 一键切换）
- 具备层级关系的原料数据库（支持“按家里现有基酒/原料找酒”）
- 自动估算的成品酒精度（ABV）与行业标准风味标签
- 制作方法、详细步骤、酒杯、冰块与装饰物
- 可溯源的历史文化背景与合规的成品图片

**核心原则：**
1. 不依赖单一第三方 API，前台绝不实时透传第三方配方数据。
2. “鸡尾酒概念”与“具体配方版本”严格解耦，不强行合并不同流派的比例。
3. 所有数据保留来源、授权、署名与审核状态。
4. 先用最小成本跑通 200–300 款精品数据（MVP），再逐步演进自动化规模化维护。

---

## 2. 数据来源矩阵与优先级

| 优先级 | 数据来源 | 核心用途 | 使用与合规要点 |
|---|---|---|---|
| **S** | **IBA 官网** / `rasmusab/iba-cocktails` | 经典鸡尾酒基础目录与官方标准 | 仅参考配方与结构，不复制官网原创图文；可用 GitHub 结构化 JSON 冷启动 |
| **A** | **Difford's Guide** | 专业比例核验、风味维度与烈度参考 | 仅作人工核验与风味校准，严禁批量抓取文本与图片 |
| **A** | **Kindred Cocktails** | 现代精调（Modern Classics）与调酒师变体 | 核验现代经典配方、创作者及酒吧出处 |
| **A** | **Liquor.com / PUNCH** | 现代调酒技巧、历史文化深度核实 | 参考知识点后用中文重新撰写 |
| **A** | **EUVS 古籍数字图书馆** | 历史原版配方与起源考证 | 优先引用已进入公有领域的历史文献 |
| **B** | **Bar Assistant (`bar-assistant/data`)** | 开源数据补充、标签体系与图片规范参考 | 分别核验代码、数据与图片许可证，切勿默认全量可商用 |
| **B** | **TheCocktailDB** | 初期批量基础数据导入 | 社区数据需严格人工纠错；商用前确认当前 API 与图片条款 |
| **B** | **Wikibooks: Bartending** | 原料层级分类学、杯具/工具百科、换算规范 | 遵循 CC BY-SA 等开放协议并保留署名 |
| **C** | **Wikipedia** | 目录查漏补缺、历史时间线索引 | 不作为配方唯一依据，引用文本须遵守 CC BY-SA |

---

## 3. 首批数据规模规划

- **阶段一（冷启动 MVP）**：精选 **200–300 款** 鸡尾酒正式上线（覆盖全部 IBA 官方经典 + 100–200 款高人气现代精调与网红款）。
- **阶段二（扩充期）**：逐步扩充至 **500–1000 款**，补齐 Tiki、低度/无酒精（Mocktail）及小众精调分类。

---

## 4. 核心数据结构设计（V2.0 升级）

### 4.1 鸡尾酒基础表 (`cocktails`)

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 唯一 ID（slug 或 UUID） |
| `name` | string | 英文标准名 |
| `name_zh` | string | 中文标准名（按术语表统一） |
| `aliases` | array | 中英文别名 |
| `category` | string | 风格分类（如 Sour, Negroni, Tiki, Spritz 等） |
| `base_spirit_id` | string | 主基酒 ID（关联 `ingredients`） |
| `description_zh` | text | 中文简介（原创/改写） |
| `history_zh` | text | 历史与文化背景（原创/改写） |
| `flavor_notes` | array | 行业标准受控风味标签（口感酒体 + 香气风味，用于标签筛选） |
| `tags` | array | 场景与风格标签（如夏季、餐前酒、经典、无酒精） |
| `difficulty` | string | 制作难度（easy / medium / hard） |
| `image_id` | string | 主图 ID |
| `verification_status` | string | `pending` / `verified` / `disputed` / `archived` |

### 4.2 配方版本表 (`recipes`)

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 配方 ID |
| `cocktail_id` | string | 所属鸡尾酒 ID |
| `recipe_name` | string | 版本名（如 "IBA 官方版"、"Difford 改良版"、"1930 Savoy 原版"） |
| `is_default` | boolean | 是否为详情页默认展示版本 |
| `creator` | string/null | 创作者/调酒师或起源酒吧 |
| `method` | string | 制作技法（shake / stir / build / blend / throw / roll） |
| `steps_zh` | array | 结构化中文制作步骤 |
| `glass` | string | 酒杯类型（标准化枚举） |
| `ice` | string | 冰块类型（大冰块/方块冰/碎冰/纯饮无冰） |
| `garnish_zh` | string | 装饰物说明 |
| `estimated_abv` | number/null | 系统自动估算的成品酒精度（%） |
| `recipe_fingerprint` | string | 基于标准毫升换算后的配方指纹 |
| `verification_status` | string | 审核状态 |

### 4.3 原料层级表 (`ingredients`) —— 核心升级

引入 `parent_id` 建立树状结构（如 `London Dry Gin` → `Dry Gin` → `Gin`），解决“有金酒却搜不到伦敦干金配方”的检索痛点。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | 原料 ID |
| `parent_id` | string/null | 父级原料 ID（用于树状继承检索） |
| `name` | string | 英文名 |
| `name_zh` | string | 中文标准名 |
| `aliases` | array | 常见别名与非标译名 |
| `category` | string | 分类（基酒/利口酒/加烈酒/果汁/糖浆/苦精/苏打等） |
| `abv` | number | 原料标准酒精度（如 40.0，无酒精为 0） |
| `is_alcoholic` | boolean | 是否含酒精 |
| `description_zh` | text | 原料风味与选购介绍 |
| `image_id` | string | 透明底原料图 ID（推荐 WebP） |

### 4.4 配方-原料关联表 (`recipe_ingredients`)

| 字段 | 类型 | 说明 |
|---|---|---|
| `recipe_id` | string | 配方 ID |
| `ingredient_id` | string | 原料 ID |
| `amount_ml` | number/null | 换算后的标准毫升数（核心：用于去重、ABV计算、单位切换） |
| `amount_raw` | number | 原始数值 |
| `unit_raw` | string | 原始单位（ml / oz / cl / dash / barspoon / drop / piece） |
| `is_optional` | boolean | 是否可选（如部分苦精或装饰性喷雾） |
| `note_zh` | string/null | 状态备注（如“现榨”、“1:1 自制”、“冰镇”） |

*(注：`sources`、`recipe_sources`、`images` 三张溯源与版权表沿用原方案设计。)*

---

## 5. 标准化、去重与 ABV 自动计算规则

### 5.1 名称与原料归一化
- 清理大小写、标点及拼写差异。
- 映射至 `ingredients` 树状词典，保留具体子类型（不强行把 London Dry Gin 改成 Gin），通过 `parent_id` 支撑宽泛搜索。

### 5.2 单位换算前置层（修复原方案指纹缺陷）
生成指纹前，所有液体用量统一换算为 `ml`：
- `1 oz = 30 ml`、`1 cl = 10 ml`、`1 barspoon ≈ 5 ml`、`1 dash ≈ 1 ml`
- 比例制（`parts`）按基酒 30 ml 或总容量 90 ml 归一化折算。

### 5.3 配方指纹与版本拆分
- 指纹组成：`排序后的(ingredient_id + 约化后的 amount_ml[允许±2ml容差]) + method`
- 指纹一致 → 合并为同一配方记录，并将新来源追加到 `recipe_sources`。
- 指纹不同 → 保留为独立配方版本，由人工决定哪条设为 `is_default = true`。

### 5.4 成品酒精度（ABV）自动估算公式
无需人工拍脑袋估算，入库时通过脚本自动计算：
$$\text{成品 ABV} \approx \frac{\sum (\text{原料用量}_{ml} \times \text{原料 ABV})}{\sum \text{原料总用量}_{ml} \times (1 + \text{技法稀释率})}$$
- 经验稀释率参考：直调 Build（10%–15%）、搅拌 Stir（20%–25%）、摇和 Shake（25%–30%）、纯饮/分层（0%）。

---

## 6. 中文本地化与内容合规策略

由于核心数据源均为英文，必须建立本地化规范，同时规避文字版权风险：

1. **建立调酒术语表（Glossary）**：在项目仓库维护 `glossary.json`，强制统一高频译名（例如统一 `Sweet Vermouth` 为“甜味美思”而非混用“红苦艾酒”，统一 `Dry Shake` 为“干摇”，`Double Strain` 为“双重过滤”）。
2. **配方数据与描述分离处理**：
   - 纯原料列表与客观比例属于事实性信息，交叉核验后直接入库。
   - 制作步骤、简介、历史背景严禁直接机翻照搬商业媒体原文；采用**“多源提取事实要点 + 结合术语表以统一口吻用中文原创重写”**（可借助大模型辅助生成初稿，再人工校对），兼顾版权安全与中文阅读体验。

---

## 7. 图片来源与处理规范

- **来源优先级**：自行拍摄 > Wikimedia Commons（明确 CC0 / CC BY 许可） > Unsplash / Pexels。
- **工程与版权规范**（参考 Bar Assistant 最佳实践）：
  - 逐张记录作者、原链接、许可证与署名要求，存入 `images` 表。
  - 下载后统一转码压缩为 **WebP** 格式（成品图高度限制 1400px，原料透明底图高度限制 600px，80% 质量），托管至自有 S3 兼容对象存储（如 Cloudflare R2 / 阿里云 OSS），彻底杜绝第三方热链失效。

---

## 8. 技术架构（务实 MVP 版）

**核心调整：前 500 款数据阶段不自建审核后台，避免过度工程化。**

| 模块 | 推荐方案 | 说明 |
|---|---|---|
| **前端与接口** | Next.js + React + TypeScript | SSR/SSG 利于 SEO，详情页可静态化缓存 |
| **数据库** | PostgreSQL | 强关系型，原生支持数组/GIN 索引（存风味标签）与递归 CTE（查原料树） |
| **审核与内容管理后台** | **Directus / Strapi（开源 Headless CMS）** 或 **飞书多维表格** | 直接连接 PostgreSQL，零代码获得审核流、字段校验、图片上传能力，省去 1–2 个月后台开发时间 |
| **数据清洗管线** | Python / TypeScript 脚本 + JSON Schema | 负责抓取冷启动数据、单位换算、指纹去重与 ABV 计算 |
| **图片存储与 CDN** | Cloudflare R2 / AWS S3 | 低成本免流量费（R2 尤其适合图片站） |

---

## 9. 分阶段实施路线图

- **阶段一：冷启动与词典搭建（第 1–2 周）**
  - 导入 `rasmusab/iba-cocktails`（约 100 款）与 Bar Assistant / TheCocktailDB 精选候选数据。
  - 参照 Wikibooks 搭建约 150–200 个核心原料的树状词典（含 `parent_id`、`abv` 和中英文术语表）。
  - 跑通单位换算、指纹去重和 ABV 自动计算脚本，写入 PostgreSQL。
- **阶段二：内容核验与本地化（第 3–4 周）**
  - 配置 Directus 或多维表格作为审核界面。
  - 对照 Difford's Guide、Kindred Cocktails 与 EUVS 核验首批 200–300 款配方，标记 `is_default`。
  - 完成中文步骤、历史背景重写与行业标准风味标签标注。
- **阶段三：视觉资产与网站上线（第 5–6 周）**
  - 为 200–300 款酒与核心原料匹配合规图片，批量转 WebP 上传对象存储并补齐署名信息。
  - 上线网站核心功能：按基酒/现有原料找酒（利用 `parent_id`）、风味筛选、ml/oz 切换、多版本配方切换。
- **阶段四：长效运营与扩充（上线后）**
  - 仅在数据量突破 1000 款或引入用户 UGC 投稿时，再考虑开发定制后台与定时自动化巡检脚本。