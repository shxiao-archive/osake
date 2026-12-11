# Osake · 居家调酒志 & 中文鸡尾酒配方库

独立、专业、可溯源的中文鸡尾酒配方库与居家调酒工具站，采用 **Dark Speakeasy（暗黑微醺酒吧）** 视觉美学，支持：

- **我的酒柜（按现有原料找酒）**：基于 `ingredients.parent_id` 的树状原料继承（拥有伦敦干金自动满足干金与金酒需求），支持三档匹配（「立即可做」「仅缺 1 样」「缺 2 样」）、基础常备品开关与「再买哪 1 瓶解锁最多新酒」添置推荐。
- **专业多维酒单探索**：支持基酒、18 个行业标准风味标签（口感与酒体 + 香气与风味）、技法、酒杯、难度、场景标签与酒柜可做状态组合过滤；站内未收录酒款支持在线扩展检索（TheCocktailDB 实时接口 + Difford's / Kindred / Liquor.com / PUNCH 一键直达）。
- **精简阅读型配方详情页**：支持多版本配方 Tab 切换（60+ 款核心经典附多版本对照）、`ml / oz` 全局单位换算、酒柜已有/缺少高亮与配方一键复制。
- **树状原料百科**：195 种核心原料按谱系与分类色标展示，附高频糖浆居家自制比例与保存期。
- **免登录本地持久化**：全部酒柜与收藏保存在 `localStorage`，支持 JSON 一键导出与导入恢复。

---

## 快速开始（本地开发）

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器（默认自动使用内置 333 款精选数据，无需先装数据库）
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
