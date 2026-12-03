import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import { TaskStore } from "./store";

const FRONTEND_DIR = resolve(import.meta.dir, "../../frontend/public");

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

function readBody(req: IncomingMessage): Promise<string> {
  const { promise, resolve: resolveBody } = Promise.withResolvers<string>();
  let data = "";
  req.on("data", (chunk: Buffer) => {
    data += chunk.toString("utf8");
  });
  req.on("end", () => resolveBody(data));
  req.on("error", () => resolveBody(""));
  return promise;
}

/** 校验标题：必须是 1~200 字符的字符串，去掉首尾空白后不可为空。 */
function validateTitle(value: unknown): string | null {
  if (typeof value !== "string") return "title 必须是字符串";
  const trimmed = value.trim();
  if (trimmed.length === 0) return "title 不能为空";
  if (trimmed.length > 200) return "title 长度不能超过 200";
  return null;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

/** 单端口服务：/api 是任务 API，其余路径返回前端静态资源。 */
export function createApp(store = new TaskStore()) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;

    if (path === "/api/health" && req.method === "GET") {
      sendJson(res, 200, { status: "ok" });
      return;
    }

    if (path === "/api/tasks" && req.method === "GET") {
      sendJson(res, 200, store.list());
      return;
    }

    if (path === "/api/tasks" && req.method === "POST") {
      const raw = await readBody(req);
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        sendJson(res, 400, { error: "请求体不是合法 JSON" });
        return;
      }
      if (typeof body !== "object" || body === null || !("title" in body)) {
        sendJson(res, 400, { error: "title 必须是字符串" });
        return;
      }
      const title = body.title;
      const error = validateTitle(title);
      if (error !== null) {
        sendJson(res, 400, { error });
        return;
      }
      sendJson(res, 201, store.create((title as string).trim()));
      return;
    }

    if (path === "/api/tasks" && req.method === "DELETE") {
      store.clear();
      res.writeHead(204);
      res.end();
      return;
    }

    if (path.startsWith("/api/")) {
      sendJson(res, 404, { error: `未知接口: ${req.method} ${path}` });
      return;
    }

    // 静态文件：只服务 frontend/public 下的白名单文件，防目录穿越。
    const rel = path === "/" ? "index.html" : path.slice(1);
    if (rel.includes("..") || rel.includes("/")) {
      res.writeHead(403);
      res.end();
      return;
    }
    const file = Bun.file(`${FRONTEND_DIR}/${rel}`);
    if (!(await file.exists())) {
      res.writeHead(404);
      res.end();
      return;
    }
    const ext = rel.slice(rel.lastIndexOf("."));
    res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream" });
    res.end(Buffer.from(await file.arrayBuffer()));
  });

  return { server, store };
}
