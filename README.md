# agents-workspaces · 任务管理示例

最小「任务管理」功能：后端提供任务的 create/list/clear HTTP API（内存存储），浏览器页面展示任务列表与创建表单。零运行时外部依赖。

## 目录

```
backend/    Bun + node:http：API 与静态页面服务（src/app.ts 路由，src/server.ts 入口，src/store.ts 内存存储）
frontend/public/  浏览器页面：index.html、app.js（原生 JS 模块，无框架）、styles.css
frontend/test/    前端组件单元测试（happy-dom）
qa/               端到端测试：真实 Chrome 驱动界面与后端联调（playwright-core）
```

## 启动

```bash
cd backend && bun run start     # http://localhost:3000（PORT 可覆盖）
```

浏览器打开 http://localhost:3000 即可使用；同一端口同时提供 `/api` 与静态页面。

## 测试（三层）

```bash
cd backend && bun test          # 后端：8 个测试，真实 HTTP，覆盖 CRUD 契约与错误路径
cd frontend && bun test         # 前端：6 个测试，happy-dom 组件渲染/交互 + API 客户端契约
cd qa && bun test               # 端到端：2 个测试，真实 Chrome 打开界面 → 创建任务 → 刷新仍在；空标题报错
```

端到端测试需要本机安装 Google Chrome（默认路径 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`），并会自行启动/关闭后端与浏览器，无需手动起服务。

## API 契约

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查，返回 `{"status":"ok"}` |
| GET | `/api/tasks` | 任务列表，`Task[]` |
| POST | `/api/tasks` | 创建任务，body `{"title": string}`（1~200 字符，去首尾空白），返回 201 与 `Task`；校验失败 400 + `{"error": 中文原因}` |
| DELETE | `/api/tasks` | 清空列表，返回 204 |

`Task = { id: number, title: string, done: boolean, createdAt: ISO 字符串 }`
