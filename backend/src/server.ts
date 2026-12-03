import { createApp } from "./app";

const port = Number(process.env.PORT ?? 3000);

createApp().listen(port, () => {
  console.log(`任务管理后端已启动: http://localhost:${port}`);
});
