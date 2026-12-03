import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "../src/app";

const { server, store } = createApp();
const started = new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
let baseUrl = "";

beforeEach(async () => {
  await started;
  store.clear();
  const addr = server.address();
  if (addr && typeof addr === "object") baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(() => server.close());

async function req(method: string, path: string, body?: unknown) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, json: text.length > 0 ? JSON.parse(text) : null };
}

describe("GET /api/health", () => {
  test("200 且 status=ok", async () => {
    const { status, json } = await req("GET", "/api/health");
    expect(status).toBe(200);
    expect(json).toEqual({ status: "ok" });
  });
});

describe("POST /api/tasks", () => {
  test("合法标题创建任务，201 且字段完整", async () => {
    const { status, json } = await req("POST", "/api/tasks", { title: "写周报" });
    expect(status).toBe(201);
    expect(json.id).toBe(1);
    expect(json.title).toBe("写周报");
    expect(json.done).toBe(false);
    expect(Number.isNaN(Date.parse(json.createdAt))).toBe(false);
  });

  test("标题去首尾空白", async () => {
    const { json } = await req("POST", "/api/tasks", { title: "  对齐规格  " });
    expect(json.title).toBe("对齐规格");
  });

  test("空标题、缺字段、超长、非法 JSON 均 400 且带中文原因", async () => {
    const blank = await req("POST", "/api/tasks", { title: "   " });
    expect(blank.status).toBe(400);
    expect(blank.json.error).toContain("不能为空");

    const missing = await req("POST", "/api/tasks", {});
    expect(missing.status).toBe(400);
    expect(missing.json.error).toContain("title");

    const long = await req("POST", "/api/tasks", { title: "x".repeat(201) });
    expect(long.status).toBe(400);

    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{坏 JSON",
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("JSON");
  });
});

describe("GET /api/tasks", () => {
  test("空列表返回 []，创建后按 id 升序列出", async () => {
    expect((await req("GET", "/api/tasks")).json).toEqual([]);
    await req("POST", "/api/tasks", { title: "任务A" });
    await req("POST", "/api/tasks", { title: "任务B" });
    const { json } = await req("GET", "/api/tasks");
    expect(json.map((t: { id: number }) => t.id)).toEqual([1, 2]);
    expect(json.map((t: { title: string }) => t.title)).toEqual(["任务A", "任务B"]);
  });
});

describe("DELETE /api/tasks", () => {
  test("204 清空列表", async () => {
    await req("POST", "/api/tasks", { title: "临时" });
    const { status } = await req("DELETE", "/api/tasks");
    expect(status).toBe(204);
    expect((await req("GET", "/api/tasks")).json).toEqual([]);
  });
});

describe("未知接口", () => {
  test("404 且说明路径", async () => {
    const { status, json } = await req("GET", "/api/nope");
    expect(status).toBe(404);
    expect(json.error).toContain("/api/nope");
  });
});

describe("静态页面", () => {
  test("GET / 返回前端首页且含创建表单", async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="task-form"');
    expect(html).toContain("任务管理");
  });
});
