import { createApp } from "./app";

const port = Number(process.env.PORT ?? 3000);
const { server } = createApp();

server.listen(port, () => {
  console.log(`任务管理服务已启动: http://localhost:${port}`);
});
