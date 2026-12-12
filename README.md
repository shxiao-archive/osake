# Osake · 居家调酒志 & 中文鸡尾酒配方库

独立、专业、可溯源的中文鸡尾酒配方库与居家调酒工具站，内置 **673 款真实摄影鸡尾酒配方**与 **271 种树状谱系原料**，支持零配置本地启动或 Docker Compose + PostgreSQL 部署。

---

## 核心功能

- **我的酒柜**：按现有原料树状匹配可做酒款与缺料添置推荐。
- **酒单探索**：多维筛选、全站快捷搜索（`⌘K` / `Ctrl+K`）与外部酒单扩展检索。
- **配方详情**：经典多版本对照、`ml / oz` 单位换算与配方一键复制。
- **原料百科**：271 种树状谱系原料与常用糖浆居家自制指南。

---

## 技术栈

- **前端**：Next.js 15（App Router / Standalone）、React 19、TypeScript、Tailwind CSS v4
- **数据与部署**：PostgreSQL 16（可选，零配置降级内置数据）、Docker Compose、Cloudflare R2（可选图床）

---

## 快速开始

### 本地开发（Node.js 20+ / pnpm）

```bash
pnpm install
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000) 即可访问（默认使用内置数据，无需先装数据库）。

### Docker Compose 部署

```bash
cp .env.example .env   # 按需修改数据库密码、站点域名及可选 R2 图床配置
docker compose up -d --build
```

---

## 目录结构

```text
.
├── src/                # Next.js 页面、API、组件、内置数据与匹配引擎
├── db/                 # PostgreSQL 建表 schema.sql 与幂等种子 seed.sql
├── public/images/      # 本地 WebP 鸡尾酒成品图及来源清单
├── scripts/            # 数据校验、种子生成、WebP 转码与 R2 同步脚本
└── tests/              # 核心逻辑单元测试
```

---

## 数据来源与致谢

- 配方参考自 [IBA Official Cocktails](https://iba-world.com/)、开源社区 [Bar Assistant](https://github.com/bar-assistant/data) 数据集与专业调酒文献，全部以中文重新整理校验。
- 站内图片来源于 Wikimedia Commons 及开源社区合规授权摄影作品，署名与许可信息记录于 `public/images/cocktails/manifest.json` 与配方元数据中。
- 在线扩展检索接入 [TheCocktailDB](https://www.thecocktaildb.com/) 公开接口。
