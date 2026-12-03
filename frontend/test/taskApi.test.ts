import { beforeEach, describe, expect, mock, test } from "bun:test";
import { createTaskApi } from "../src/taskApi";

/** 构造可编程的 fetch mock：按 path+method 返回预设响应。 */
function mockFetch(
  handler: (path: string, init?: RequestInit) => { status: number; body: unknown },
) {
  return mock(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const path = url.replace(/^https?:\/\/[^/]+/, "");
    const { status, body } = handler(path, init);
    return new Response(JSON.stringify(body), { status });
  });
}

beforeEach(() => {
  mock.restore();
});

describe("createTaskApi.list", () => {
  test("GET /tasks 返回任务数组", async () => {
    const tasks = [{ id: 1, title: "任务A", done: false, createdAt: "2026-12-03T00:00:00.000Z" }];
    const fetchMock = mockFetch(() => ({ status: 200, body: tasks }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const api = createTaskApi("http://test");
    const result = await api.list();
    expect(result).toEqual(tasks);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("后端 4xx 时抛出携带 error 信息的异常", async () => {
    globalThis.fetch = mockFetch(() => ({ status: 400, body: { error: "title 不能为空" } })) as unknown as typeof fetch;
    const api = createTaskApi("http://test");
    expect(api.list()).rejects.toThrow("title 不能为空");
  });
});

describe("createTaskApi.create", () => {
  test("POST /tasks 携带 JSON title，返回创建的任务", async () => {
    let capturedInit: RequestInit | undefined;
    const created = { id: 1, title: "写周报", done: false, createdAt: "2026-12-03T00:00:00.000Z" };
    globalThis.fetch = mockFetch((path, init) => {
      if (path !== "/tasks") return { status: 404, body: { error: "not found" } };
      capturedInit = init;
      return { status: 201, body: created };
    }) as unknown as typeof fetch;

    const api = createTaskApi("http://test");
    const result = await api.create({ title: "写周报" });
    expect(result).toEqual(created);
    if (capturedInit?.method !== "POST") throw new Error(`应为 POST，实际: ${capturedInit?.method}`);
    expect(JSON.parse(String(capturedInit.body))).toEqual({ title: "写周报" });
  });

  test("非法 JSON 响应体时抛出异常而非静默返回", async () => {
    globalThis.fetch = mock(async () => new Response("not json", { status: 200 })) as unknown as typeof fetch;
    const api = createTaskApi("http://test");
    expect(api.list()).rejects.toThrow();
  });
});
