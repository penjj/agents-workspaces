import { afterAll, beforeEach, describe, test } from "bun:test";
import { createApp, resetTasks, type Task } from "../src/app";

const server = createApp();
let baseUrl = "";

beforeEach(() => {
  resetTasks();
});

const started = new Promise<void>((resolve) => {
  server.listen(0, "127.0.0.1", () => resolve());
});
started.then(() => {
  const addr = server.address();
  if (addr && typeof addr === "object") baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(() => {
  server.close();
});

interface HttpResult {
  status: number;
  json: unknown;
}

async function request(method: string, path: string, body?: unknown): Promise<HttpResult> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, json: text.length > 0 ? JSON.parse(text) : null };
}

function expectTaskShape(task: unknown): void {
  const t = task as Record<string, unknown>;
  if (typeof t.id !== "number") throw new Error(`id 应为 number，实际: ${JSON.stringify(t.id)}`);
  if (typeof t.title !== "string") throw new Error(`title 应为 string，实际: ${JSON.stringify(t.title)}`);
  if (typeof t.done !== "boolean") throw new Error(`done 应为 boolean，实际: ${JSON.stringify(t.done)}`);
  if (typeof t.createdAt !== "string" || Number.isNaN(Date.parse(t.createdAt)))
    throw new Error(`createdAt 应为 ISO 时间字符串，实际: ${JSON.stringify(t.createdAt)}`);
}

describe("GET /health", () => {
  test("返回 200 与 ok 状态", async () => {
    await started;
    const { status, json } = await request("GET", "/health");
    if (status !== 200) throw new Error(`期望 200，实际 ${status}`);
    if (JSON.stringify(json) !== JSON.stringify({ status: "ok" }))
      throw new Error(`health 契约不符: ${JSON.stringify(json)}`);
  });
});

describe("POST /tasks", () => {
  test("合法标题创建任务，返回 201 与完整任务对象", async () => {
    await started;
    const { status, json } = await request("POST", "/tasks", { title: "写周报" });
    if (status !== 201) throw new Error(`期望 201，实际 ${status}`);
    expectTaskShape(json);
    const t = json as Task;
    if (t.title !== "写周报") throw new Error(`title 应原样保存，实际: ${t.title}`);
    if (t.done !== false) throw new Error(`新任务 done 应为 false，实际: ${t.done}`);
    if (t.id !== 1) throw new Error(`首个任务 id 应为 1，实际: ${t.id}`);
  });

  test("标题仅含空白视为空，返回 400 与中文错误信息", async () => {
    await started;
    const { status, json } = await request("POST", "/tasks", { title: "   " });
    if (status !== 400) throw new Error(`期望 400，实际 ${status}`);
    const err = (json as { error?: string }).error;
    if (typeof err !== "string" || !err.includes("不能为空"))
      throw new Error(`错误信息应说明 title 不能为空，实际: ${JSON.stringify(json)}`);
  });

  test("缺少 title 字段返回 400", async () => {
    await started;
    const { status, json } = await request("POST", "/tasks", {});
    if (status !== 400) throw new Error(`期望 400，实际 ${status}`);
    const err = (json as { error?: string }).error;
    if (err !== "title 必须是字符串") throw new Error(`错误信息不符: ${JSON.stringify(json)}`);
  });

  test("非法 JSON 请求体返回 400", async () => {
    await started;
    const res = await fetch(`${baseUrl}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    if (res.status !== 400) throw new Error(`期望 400，实际 ${res.status}`);
    const json = (await res.json()) as { error?: string };
    if (typeof json.error !== "string") throw new Error(`应返回 error 字段: ${JSON.stringify(json)}`);
  });

  test("超长标题（>200 字符）返回 400", async () => {
    await started;
    const { status } = await request("POST", "/tasks", { title: "x".repeat(201) });
    if (status !== 400) throw new Error(`期望 400，实际 ${status}`);
  });
});

describe("GET /tasks", () => {
  test("空列表返回 200 与 []", async () => {
    await started;
    const { status, json } = await request("GET", "/tasks");
    if (status !== 200) throw new Error(`期望 200，实际 ${status}`);
    if (JSON.stringify(json) !== "[]") throw new Error(`空列表应为 []，实际: ${JSON.stringify(json)}`);
  });

  test("创建后能按 id 升序列出全部任务", async () => {
    await started;
    await request("POST", "/tasks", { title: "任务A" });
    await request("POST", "/tasks", { title: "任务B" });
    const { status, json } = await request("GET", "/tasks");
    if (status !== 200) throw new Error(`期望 200，实际 ${status}`);
    const list = json as Task[];
    if (!Array.isArray(list) || list.length !== 2) throw new Error(`期望 2 条任务，实际: ${JSON.stringify(list)}`);
    if (list[0].id !== 1 || list[1].id !== 2) throw new Error(`id 应升序 1,2，实际: ${list.map((t) => t.id)}`);
    if (list[0].title !== "任务A" || list[1].title !== "任务B")
      throw new Error(`标题不符: ${JSON.stringify(list.map((t) => t.title))}`);
    list.forEach(expectTaskShape);
  });
});

describe("未知路由", () => {
  test("返回 404 与错误说明", async () => {
    await started;
    const { status, json } = await request("GET", "/nope");
    if (status !== 404) throw new Error(`期望 404，实际 ${status}`);
    const err = (json as { error?: string }).error;
    if (typeof err !== "string" || !err.includes("/nope"))
      throw new Error(`错误信息应包含路径，实际: ${JSON.stringify(json)}`);
  });
});
