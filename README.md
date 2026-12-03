# agents-workspaces · 任务管理示例

最小「任务管理」功能：后端提供任务的 create/list HTTP API（内存存储），前端提供任务列表展示与创建表单。零业务依赖（仅 devDependency：vite / typescript / happy-dom / @types/bun）。

## 目录

```
backend/   Bun + node:http 实现的 API 服务（src/app.ts 路由与内存数据，src/server.ts 入口）
frontend/  原生 TypeScript DOM 组件（src/taskApi.ts API 客户端，src/taskPanel.ts 组件，Vite 开发服务器）
product/   产品文档（预留）
qa/        测试相关说明（预留）
```

## 启动

```bash
# 后端（默认 3000 端口，可用 PORT 环境变量覆盖）
cd backend && bun run start

# 前端（5173 端口，/api 代理到后端 3000）
cd frontend && bun run dev
```

浏览器打开 http://localhost:5173 即可使用。

## 测试

```bash
# 后端：9 个测试，覆盖 /health、create/list 契约、错误路径（空标题/超长标题/非法 JSON/404）
cd backend && bun test

# 前端：10 个测试，覆盖 API 客户端契约（mock fetch）与组件渲染/交互（happy-dom，无需真实浏览器）
cd frontend && bun test
```

## API 契约

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 健康检查，返回 `{"status":"ok"}` |
| GET | `/tasks` | 任务列表，`Task[]` |
| POST | `/tasks` | 创建任务，body `{"title": string}`（1~200 字符，去除首尾空白），返回 201 与 `Task`；校验失败 400 + `{"error": 中文原因}` |
| DELETE | `/tasks` | 清空列表，返回 204 |

`Task = { id: number, title: string, done: boolean, createdAt: ISO 字符串 }`
