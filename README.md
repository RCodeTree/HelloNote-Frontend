# Hello!Note Frontend

Hello!Note 的前端单页应用，基于 Vue 3 + TypeScript + Vite，使用 Pinia 管理状态、Vue Router 管理路由、Tailwind CSS 编写样式。生产环境构建为静态资源，由 Nginx 托管并反向代理后端接口。

## 技术栈

- Vue 3.5（`<script setup>` SFC）
- TypeScript + Vite 8
- Vue Router + Pinia
- Tailwind CSS 3 + PostCSS
- pnpm 12.16.1（见 `package.json` 的 `packageManager`）
- Node.js 24（Docker 构建阶段使用 `node:24-slim`）

## 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发服务器（127.0.0.1:5173）
pnpm dev

# 3. 类型检查 + 生产构建，产物在 dist/
pnpm build

# 4. 本地预览构建产物
pnpm preview
```

开发服务器监听 `127.0.0.1:5173`，Vite 会将 `/api` 和 `/uploads` 代理到 `http://127.0.0.1:8000`，因此开发时无需配置跨域。

## 目录结构

```text
HelloNote-Frontend/
├── src/
│   ├── main.ts / App.vue         # 应用入口与根组件
│   ├── router/                   # 路由定义
│   ├── stores/                   # Pinia 状态
│   ├── services/                 # 请求封装
│   ├── components/               # 通用组件
│   ├── layouts/                  # 布局组件
│   ├── composables/ / directives/
│   ├── assets/                   # 静态资源
│   └── modules/                  # 按业务域组织的页面与 API
│       ├── auth/                 # 登录、注册
│       ├── home/                 # 首页
│       ├── notes/                # 笔记列表、编辑器、公开笔记
│       ├── dashboard/            # 面板统计与活跃度日历
│       ├── friends/              # 笔友与在线状态
│       ├── chat/                 # 私聊
│       └── notifications/        # 通知
├── .env.example                  # 环境变量模板
├── vite.config.ts                # 别名、开发服务器与代理
├── tailwind.config.js / postcss.config.js
└── Dockerfile                    # 构建静态资源并交给 Nginx 运行
```

## 环境变量

模板见 `.env.example`，实际值写入 `.env.development` / `.env.production`（已被 `.gitignore` 忽略）。

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | 请求基础路径 | `/api/v1` |

注意：`VITE_` 前缀的变量会在 **构建期** 由 Vite 编译进静态资源，运行时再修改容器内的 `.env` 不会生效。生产环境如需更换 API 地址，必须重新执行 `pnpm build` 或重新构建镜像。不要在该类变量中放密钥等敏感信息。

## 与后端的约定

- 后端字段为 `snake_case`，各模块的 `api/` 层会转换为前端使用的 `camelCase`（例如 `last_active_at` → `lastActiveAt`）。
- 后端接口统一挂在前端的 `VITE_API_BASE_URL`（默认 `/api/v1`）下，由 Nginx 或 Vite 代理转发到 FastAPI。
- 数据库中的 DATETIME 是不带时区标记的业务本地时间（UTC+8）。`new Date(value)` 会按浏览器本地时区解析，因此 `src/modules/friends/utils/presence.ts` 不再补 `Z`；若额外补 UTC 标记，会导致在线状态出现 8 小时偏差。

## Docker 构建

```bash
docker build -t hellonote-frontend:local .
```

镜像为两阶段构建：

1. `node:24-slim` 中用 pnpm 安装依赖并执行 `pnpm build`；
2. `nginx:alpine` 承载 `dist/`，监听 80 端口，`/health` 用于容器健康检查。

生产用的 `nginx.conf` 不在镜像内，由部署侧的 compose 挂载，详见 [`../HelloNote-Deploy/README.md`](../HelloNote-Deploy/README.md)。

## 部署

生产镜像由 CI 构建并推送到 GHCR，服务器侧通过 compose 拉取更新。前端环境变量的变更需要重新构建镜像才能生效。
