import { beforeEach, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import { api, mountTaskApp, renderItem } from "../public/app.js";

describe("api 客户端", () => {
  test("GET 返回任务数组", async () => {
    const tasks = [{ id: 1, title: "任务A", done: false, createdAt: "2026-01-01T00:00:00.000Z" }];
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchFn = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(tasks), { status: 200 });
    }) as FetchFn;
    const result = await api("GET", "/tasks", undefined, fetchFn);
    expect(result).toEqual(tasks);
    expect(calls[0].url).toBe("/api/tasks");
    expect(calls[0].init?.method).toBe("GET");
  });

  test("非 2xx 抛出后端 error 文案", async () => {
    const fetchFn = (async () =>
      new Response(JSON.stringify({ error: "title 不能为空" }), { status: 400 })) as FetchFn;
    let message = "";
    try {
      await api("POST", "/tasks", { title: "" }, fetchFn);
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toBe("title 不能为空");
  });
});

describe("组件渲染与交互", () => {
  let documentRef: Document;
  let windowRef: Window;

  beforeEach(() => {
    windowRef = new Window({ url: "http://localhost/" });
    documentRef = windowRef.document;
  });

  function mountWith(fetchFn: FetchFn) {
    documentRef.body.innerHTML = `
      <form id="task-form"><input id="task-input" /><button type="submit">创建</button></form>
      <p id="task-error"></p><ul id="task-list"></ul>
    `;
    const form = documentRef.getElementById("task-form") as HTMLFormElement;
    const input = documentRef.getElementById("task-input") as HTMLInputElement;
    const errorEl = documentRef.getElementById("task-error") as HTMLElement;
    const listEl = documentRef.getElementById("task-list") as HTMLElement;
    return { form, input, errorEl, listEl, ...mountTaskApp({ form, input, errorEl, listEl }, fetchFn, documentRef) };
  }

  test("初始加载渲染任务列表", async () => {
    const fetchFn = (async () =>
      new Response(JSON.stringify([{ id: 1, title: "初始任务", done: false, createdAt: "x" }]), {
        status: 200,
      })) as FetchFn;
    const { listEl, ready } = mountWith(fetchFn);
    await ready;
    const items = listEl.querySelectorAll('[data-testid="task-item"]');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain("初始任务");
  });

  test("提交创建任务：POST、清空输入、刷新列表", async () => {
    const calls: Array<{ method?: string; body?: string }> = [];
    let created = false;
    const fetchFn = (async (_url: string, init?: RequestInit) => {
      calls.push({ method: init?.method, body: init?.body as string });
      if (init?.method === "POST") {
        created = true;
        return new Response(JSON.stringify({ id: 1, title: "新任务", done: false, createdAt: "x" }), {
          status: 201,
        });
      }
      return new Response(
        JSON.stringify(created ? [{ id: 1, title: "新任务", done: false, createdAt: "x" }] : []),
        { status: 200 },
      );
    }) as FetchFn;
    const { form, input, listEl, ready, settled } = mountWith(fetchFn);
    await ready;
    input.value = "新任务";
    form.dispatchEvent(new windowRef.Event("submit", { cancelable: true, bubbles: true }));
    await settled();

    expect(calls.some((c) => c.method === "POST" && c.body === JSON.stringify({ title: "新任务" }))).toBe(true);
    expect(input.value).toBe("");
    expect(listEl.textContent).toContain("新任务");
  });

  test("创建失败时展示错误且不清空输入", async () => {
    const fetchFn = (async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return new Response(JSON.stringify({ error: "title 不能为空" }), { status: 400 });
      }
      return new Response("[]", { status: 200 });
    }) as FetchFn;
    const { form, input, errorEl, ready, settled } = mountWith(fetchFn);
    await ready;
    input.value = "   ";
    form.dispatchEvent(new windowRef.Event("submit", { cancelable: true, bubbles: true }));
    await settled();

    expect(errorEl.textContent).toBe("title 不能为空");
    expect(input.value).toBe("   ");
  });

  test("renderItem 的 li 带 data-testid，只读勾选框反映 done", () => {
    const li = renderItem({ id: 1, title: "已完成", done: true, createdAt: "x" }, documentRef);
    expect(li.getAttribute("data-testid")).toBe("task-item");
    const box = li.querySelector("input") as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(box.disabled).toBe(true);
  });
});
