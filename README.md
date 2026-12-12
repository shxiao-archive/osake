# Osake · 居家调酒志 & 中文鸡尾酒配方库

独立、专业、可溯源的中文鸡尾酒配方库与居家调酒工具站，采用 **Dark Speakeasy（暗黑微醺酒吧）** 视觉美学，支持：

- **我的酒柜（按现有原料找酒）**：基于 `ingredients.parent_id` 的树状原料继承（拥有伦敦干金自动满足干金与金酒需求），支持三档匹配（「立即可做」「仅缺 1 样」「缺 2 样」）、基础常备品开关与「再买哪 1 瓶解锁最多新酒」添置推荐。
- **专业多维酒单探索**：支持基酒、18 个行业标准风味标签（口感与酒体 + 香气与风味）、技法、酒杯、难度、场景标签与酒柜可做状态组合过滤；站内未收录酒款支持在线扩展检索（TheCocktailDB 实时接口 + Difford's / Kindred / Liquor.com / PUNCH 一键直达）。
- **精简阅读型配方详情页**：支持多版本配方 Tab 切换（60+ 款核心经典附多版本对照）、`ml / oz` 全局单位换算、酒柜已有/缺少高亮与配方一键复制。
- **树状原料百科**：271 种核心原料按谱系与分类色标展示，附高频糖浆居家自制比例与保存期。
- **免登录本地持久化**：全部酒柜与收藏保存在 `localStorage`，支持 JSON 一键导出与导入恢复。

---

## 快速开始（本地开发）

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器（默认自动使用内置 673 款精选数据，无需先装数据库）
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000) 即可访问。

---

## 常用脚本

| 命令 | 说明 |
|---|---|
| `pnpm dev` | 启动本地开发服务器 |
| `pnpm build` | 生产环境构建（Next.js standalone） |
| `pnpm test` | 运行核心匹配引擎、单位换算、配方指纹与 ABV 单元测试 |
| `pnpm data:check` | 校验全部原料树、外键、风味词表、本地图片存在性、配方指纹与 ABV 偏差 |
| `pnpm data:seed` | 生成幂等的 PostgreSQL 种子文件 `db/seed.sql` |
| `pnpm data:import-iba` | 从开源 IBA 数据集拉取冷启动候选酒单并输出缺口原料报告 |
| `pnpm images:webp` | 将非 WebP 图片统一转码压缩为 WebP（限高 1400px，80% 质量）并更新清单 |
| `pnpm images:sync-r2` | 将本地图片增量同步至 Cloudflare R2（支持 `--dry-run` / `--force` / `--prune`） |

---

## Cloudflare R2 图片托管（可选）

默认零配置时，站点直接从 `public/images/cocktails/` 提供本地 WebP 图片；若生产环境希望通过 **Cloudflare R2 + CDN** 托管图片并瘦身 Docker 镜像：

1. 在 Cloudflare R2 创建存储桶，开启公开访问域名（`pub-xxx.r2.dev` 或自定义域名如 `https://img.example.com`），并创建带读写权限的 S3 API Token。
2. 在 `.env` 中填入：
   ```env
   NEXT_PUBLIC_IMAGE_BASE_URL="https://img.example.com"
   R2_ACCOUNT_ID="你的 Cloudflare Account ID"
   R2_BUCKET="你的存储桶名称"
   R2_ACCESS_KEY_ID="..."
   R2_SECRET_ACCESS_KEY="..."
   ```
3. 执行增量上传（自动跳过 MD5 一致的已传文件，并校验公开访问链路）：
   ```bash
   pnpm images:sync-r2
   ```
4. 使用 `docker compose up -d --build` 重新构建时，镜像会自动将图片 URL 切换至 R2，并跳过打包本地 `public/images/cocktails/` 大图。

---

## 服务器部署（Docker Compose 一键启动）

项目内置多阶段生产 `Dockerfile` 与 `docker-compose.yml`（同时启动 **PostgreSQL 16** 与 **Osake Next.js** 服务，首次启动自动建表并导入 `db/seed.sql`）：

```bash
# 1. 复制环境变量并修改密码与域名
cp .env.example .env

# 2. 构建并后台启动全栈服务
docker compose up -d --build

# 3. 检查服务健康状态
curl http://localhost:3000/api/health
```

健康检查接口返回 `dataSource: "postgres"` 即表示已成功连接 PostgreSQL 数据库；若未配置 `DATABASE_URL`，应用会自动降级为内置本地数据运行。

> **已有数据卷更新数据**：`docker-entrypoint-initdb.d` 仅在首次初始化空卷时执行。后续拉取新版本酒库后，运行下面一条命令即可幂等同步最新 `db/seed.sql`：
> ```bash
> docker compose exec -T postgres psql -U osake -d osake < db/seed.sql
> ```

---

## 相关文档
- 数据架构与合规方案：[data.md](./data.md)
- 功能与界面设计文档：[design.md](./design.md)
