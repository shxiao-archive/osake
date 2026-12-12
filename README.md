# Osake · 居家调酒志 & 中文鸡尾酒配方库

独立、专业、可溯源的中文鸡尾酒配方库与居家调酒工具站，采用 **Dark Speakeasy（暗黑微醺酒吧）** 视觉美学，内置 **673 款真实摄影鸡尾酒配方**与 **271 种树状谱系原料**，支持零配置本地启动或 Docker Compose + PostgreSQL 全栈部署。

---

## 核心功能

- **我的酒柜（按现有原料找酒）**：基于 `ingredients.parent_id` 的树状原料继承（例如拥有「伦敦干金」即可自动满足「干金」与「金酒」需求），支持「立即可做」「仅缺 1 样」「缺 2 样」三档匹配、基础常备品开关，以及「再买哪 1 瓶解锁最多新酒」添置推荐。
- **专业多维酒单探索**：支持基酒、18 个行业标准风味标签（口感与酒体 + 香气与风味）、技法、酒杯、难度、场景标签与酒柜可做状态组合过滤；支持全站快捷搜索（`⌘K` / `Ctrl+K`），站内未收录酒款支持在线扩展检索（TheCocktailDB 实时接口 + Difford's / Kindred / Liquor.com / PUNCH 一键直达）。
- **精简阅读型配方详情页**：70+ 款经典附多版本配方 Tab 对照，支持 `ml / oz` 全局单位换算、酒柜已有/缺少原料高亮与配方一键复制。
- **树状原料百科**：271 种核心原料按谱系与分类色标展示，附常用糖浆与风味配料的居家自制比例及保存期说明。
- **免登录本地持久化**：全部酒柜与收藏保存在浏览器 `localStorage`，支持 JSON 一键导出与导入恢复。

---

## 技术栈

- **框架与样式**：Next.js 15（App Router / Standalone）、React 19、TypeScript、Tailwind CSS v4、Lucide Icons
- **数据层**：PostgreSQL 16（可选，未配置 `DATABASE_URL` 时自动无缝降级为内置本地数据）
- **图片与部署**：WebP 本地静态资源 / 可选 Cloudflare R2（S3 API）对象存储 + Docker Compose 多阶段构建

---

## 快速开始（本地开发）

需要 Node.js 20+ 与 pnpm（建议使用 Node.js 22）。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器（零配置，默认使用内置 673 款鸡尾酒数据，无需先装数据库）
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000) 即可访问。

---

## 目录结构

```text
.
├── src/
│   ├── app/            # Next.js App Router 页面与 API（/api/cocktails, /api/ingredients, /api/search, /api/health）
│   ├── components/     # 导航、酒单探索、酒柜、配方版本切换、搜索弹窗等组件
│   ├── context/        # CatalogContext 与 localStorage 持久化 UserStateContext
│   ├── data/           # 内置配方、多版本对照与树状原料数据
│   └── lib/            # 数据库访问、树状匹配引擎、筛选、单位换算与图片 URL 解析
├── db/                 # PostgreSQL 建表 schema.sql 与幂等种子数据 seed.sql
├── public/images/      # 本地 WebP 鸡尾酒成品图及来源清单
├── scripts/            # 数据校验、种子生成、WebP 转码与 Cloudflare R2 增量同步脚本
└── tests/              # 核心匹配引擎、单位换算、配方指纹、ABV 与图片解析单元测试
```

---

## 常用脚本

| 命令 | 说明 |
|---|---|
| `pnpm dev` | 启动本地开发服务器 |
| `pnpm build` | 生产环境构建（Next.js standalone） |
| `pnpm start` | 启动生产构建产物 |
| `pnpm lint` | 运行 ESLint 检查 |
| `pnpm test` | 运行核心匹配引擎、单位换算、配方指纹、ABV 与图片 URL 单元测试 |
| `pnpm data:check` | 校验全部原料树、外键引用、风味词表、本地图片存在性、配方指纹与数据完整性 |
| `pnpm data:seed` | 生成幂等的 PostgreSQL 种子文件 `db/seed.sql` |
| `pnpm data:normalize` | 规范化本地导入的配方与原料数据 |
| `pnpm data:import-iba` | 从开源 IBA 数据集拉取候选酒单并输出缺口原料报告 |
| `pnpm images:webp` | 将非 WebP 图片统一转码压缩为 WebP（限高 1400px，80% 质量）并更新清单 |
| `pnpm images:sync-r2` | 将本地图片增量同步至 Cloudflare R2（支持 `--dry-run` / `--force` / `--prune`） |

---

## Cloudflare R2 图片托管（可选）

默认零配置时，站点直接从 `public/images/cocktails/` 提供本地 WebP 图片；若希望在生产环境通过 **Cloudflare R2 + CDN** 托管图片并瘦身 Docker 镜像：

1. 在 Cloudflare R2 创建存储桶，开启公开访问域名（`pub-xxx.r2.dev` 或自定义域名如 `https://img.example.com`），并创建带读写权限的 S3 API Token。
2. 在本地 `.env` 中填入（**请勿提交 `.env` 至 Git**）：
   ```env
   NEXT_PUBLIC_IMAGE_BASE_URL="https://img.example.com"
   R2_ACCOUNT_ID="你的 Cloudflare Account ID"
   R2_BUCKET="你的存储桶名称"
   R2_ACCESS_KEY_ID="你的 R2 Access Key ID"
   R2_SECRET_ACCESS_KEY="你的 R2 Secret Access Key"
   ```
3. 执行增量上传（自动跳过 MD5 一致的已传文件，并校验公开访问链路）：
   ```bash
   pnpm images:sync-r2
   ```
4. 配置好 `NEXT_PUBLIC_IMAGE_BASE_URL` 后执行 `docker compose up -d --build`，镜像会自动将图片 URL 指向 R2，并跳过打包本地 `public/images/cocktails/` 大图。

---

## 服务器部署（Docker Compose）

项目内置多阶段生产 `Dockerfile` 与 `docker-compose.yml`（同时启动 **PostgreSQL 16** 与 **Osake Next.js** 服务，首次启动空卷时自动建表并导入 `db/seed.sql`）：

```bash
# 1. 复制环境变量模板，并务必修改 POSTGRES_PASSWORD 与 NEXT_PUBLIC_SITE_URL
cp .env.example .env

# 2. 构建并后台启动全栈服务（若服务器内存较小如 1–2 GB，可在 .env 中设置 LOW_MEMORY_BUILD=1）
docker compose up -d --build

# 3. 检查服务健康状态
curl http://localhost:3000/api/health
```

- 健康检查接口返回 `dataSource: "postgres"` 即表示已成功连接 PostgreSQL；若未配置 `DATABASE_URL`，应用会自动降级为内置本地数据运行。
- PostgreSQL 端口默认仅在 Docker Compose 内部网络开放，不直接暴露至宿主机公网。

> **已有数据卷增量更新酒库**：`docker-entrypoint-initdb.d` 仅在首次初始化空卷时执行。后续拉取新版本数据后，运行以下命令即可幂等同步最新 `db/seed.sql`：
> ```bash
> docker compose exec -T postgres psql -U osake -d osake < db/seed.sql
> ```

---

## 数据来源与致谢

- 经典配方参考自 [IBA Official Cocktails](https://iba-world.com/)、开源社区 [Bar Assistant](https://github.com/bar-assistant/data) 数据集与专业调酒文献，全部以中文重新整理校验。
- 站内图片来源于 Wikimedia Commons 及开源社区 CC/合规授权摄影作品，具体署名与许可信息记录于各配方元数据与 `public/images/cocktails/manifest.json`。
- 在线扩展检索接入了 [TheCocktailDB](https://www.thecocktaildb.com/) 公开接口。
