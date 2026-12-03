import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { mountTaskPanel } from "../src/taskPanel";
import type { Task, TaskApi } from "../src/taskApi";

beforeAll(() => {
  GlobalRegistrator.register();
});

afterAll(() => {
  GlobalRegistrator.unregister();
});

function byTestId(root: ParentNode, id: string): HTMLElement {
  const el = root.querySelector(`[data-testid="${id}"]`);
  if (!(el instanceof HTMLElement)) throw new Error(`找不到 data-testid=${id} 的元素`);
  return el;
}

function items(root: HTMLElement): string[] {
  return [...root.querySelectorAll('[data-testid="task-item"]')].map((el) => el.textContent);
}

/** 可编程 TaskApi stub：记录调用，返回预设值或抛错。 */
function stubApi(opts: {
  listResult?: Task[];
  listError?: Error;
  createResult?: Task;
  createError?: Error;
}): TaskApi & { calls: { method: string; arg: unknown }[] } {
  const calls: { method: string; arg: unknown }[] = [];
  return {
    calls,
    list() {
      calls.push({ method: "list", arg: undefined });
      if (opts.listError) return Promise.reject(opts.listError);
      return Promise.resolve(opts.listResult ?? []);
    },
    create(draft) {
      calls.push({ method: "create", arg: draft });
      if (opts.createError) return Promise.reject(opts.createError);
      return Promise.resolve(opts.createResult ?? { id: 1, title: draft.title, done: false, createdAt: "" });
    },
  };
}

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

beforeEach(() => {
  mock.restore();
  document.body.innerHTML = "";
  const root = document.createElement("div");
  root.id = "app";
  document.body.append(root);
});

describe("mountTaskPanel 渲染契约", () => {
  test("挂载后渲染输入框、按钮与列表容器", () => {
    const root = document.getElementById("app") as HTMLElement;
    mountTaskPanel(root, stubApi({}));
    byTestId(root, "task-input") as HTMLInputElement;
    byTestId(root, "task-add");
    byTestId(root, "task-list");
    byTestId(root, "task-error");
  });

  test("初始 list() 结果渲染为任务条目", async () => {
    const root = document.getElementById("app") as HTMLElement;
    mountTaskPanel(root, stubApi({
      listResult: [
        { id: 1, title: "任务A", done: false, createdAt: "" },
        { id: 2, title: "任务B", done: true, createdAt: "" },
      ],
    }));
    await flush();
    expect(items(root)).toEqual(["任务A", "任务B"]);
  });

  test("list() 失败时错误信息可见且列表为空", async () => {
    const root = document.getElementById("app") as HTMLElement;
    mountTaskPanel(root, stubApi({ listError: new Error("连接失败") }));
    await flush();
    expect(byTestId(root, "task-error").textContent).toContain("连接失败");
    expect(items(root)).toEqual([]);
  });
});

describe("mountTaskPanel 创建交互", () => {
  test("点击创建按钮：以输入值为 title 调用 create，成功后清空输入并刷新列表", async () => {
    const root = document.getElementById("app") as HTMLElement;
    const api = stubApi({
      createResult: { id: 1, title: "新任务", done: false, createdAt: "" },
      listResult: [{ id: 1, title: "新任务", done: false, createdAt: "" }],
    });
    mountTaskPanel(root, api);
    const input = byTestId(root, "task-input") as HTMLInputElement;
    input.value = "新任务";
    byTestId(root, "task-add").click();
    await flush();
    expect(api.calls.map((c) => c.method)).toEqual(["list", "create", "list"]);
    expect(api.calls[1].arg).toEqual({ title: "新任务" });
    expect(input.value).toBe("");
    expect(items(root)).toEqual(["新任务"]);
  });

  test("Enter 键同样触发创建", async () => {
    const root = document.getElementById("app") as HTMLElement;
    const api = stubApi({});
    mountTaskPanel(root, api);
    const input = byTestId(root, "task-input") as HTMLInputElement;
    input.value = "回车创建";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await flush();
    expect(api.calls).toContainEqual({ method: "create", arg: { title: "回车创建" } });
  });

  test("create() 失败时展示后端错误信息且不清空输入", async () => {
    const root = document.getElementById("app") as HTMLElement;
    const api = stubApi({ createError: new Error("title 不能为空") });
    mountTaskPanel(root, api);
    const input = byTestId(root, "task-input") as HTMLInputElement;
    input.value = "   ";
    byTestId(root, "task-add").click();
    await flush();
    expect(byTestId(root, "task-error").textContent).toBe("title 不能为空");
    expect(input.value).toBe("   ");
  });
});
