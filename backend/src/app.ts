import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
}

/** 内存任务表；id 单调递增，重启即清空。 */
let tasks: Task[] = [];
let nextId = 1;

export function resetTasks(): void {
  tasks = [];
  nextId = 1;
}

export function listTasks(): Task[] {
  return [...tasks];
}

interface ParsedBody {
  title?: unknown;
}

/** 校验并规范化创建请求体；返回错误消息或 null 表示通过。 */
function validateTitle(body: ParsedBody): string | null {
  if (typeof body.title !== "string") return "title 必须是字符串";
  const title = body.title.trim();
  if (title.length === 0) return "title 不能为空";
  if (title.length > 200) return "title 长度不能超过 200";
  return null;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}

/** 读取请求体；超过 64KB 直接截断为错误路径使用。 */
function readBody(req: IncomingMessage): Promise<string> {
  const { promise, resolve } = Promise.withResolvers<string>();
  let data = "";
  req.on("data", (chunk: Buffer) => {
    data += chunk.toString("utf8");
    if (data.length > 65536) req.destroy();
  });
  req.on("end", () => resolve(data));
  req.on("error", () => resolve(""));
  return promise;
}

/** 纯路由处理函数，供 http server 与测试共同使用。 */
export async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const path = url.pathname;

  if (path === "/health" && req.method === "GET") {
    sendJson(res, 200, { status: "ok" });
    return;
  }

  if (path === "/tasks" && req.method === "GET") {
    sendJson(res, 200, tasks);
    return;
  }

  if (path === "/tasks" && req.method === "POST") {
    const raw = await readBody(req);
    let body: ParsedBody;
    try {
      body = JSON.parse(raw) as ParsedBody;
    } catch {
      sendJson(res, 400, { error: "请求体不是合法 JSON" });
      return;
    }
    const error = validateTitle(body);
    if (error !== null) {
      sendJson(res, 400, { error });
      return;
    }
    const task: Task = {
      id: nextId++,
      title: (body.title as string).trim(),
      done: false,
      createdAt: new Date().toISOString(),
    };
    tasks.push(task);
    sendJson(res, 201, task);
    return;
  }

  if (path === "/tasks" && req.method === "DELETE") {
    tasks = [];
    res.writeHead(204);
    res.end();
    return;
  }

  sendJson(res, 404, { error: `未知路由: ${req.method} ${path}` });
}

export function createApp() {
  return createServer((req, res) => {
    void handle(req, res);
  });
}
