import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: {
      // 前端统一走 /api 前缀，转发到本地后端，避免跨域
      "/api": {
        target: "http://localhost:3000",
        rewrite: (path: string) => path.replace(/^\/api/, ""),
      },
    },
  },
});
