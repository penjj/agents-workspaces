import type { Task, TaskApi } from "./taskApi";

/**
 * 任务面板：挂载到 root 元素，渲染列表 + 创建表单。
 * 纯 DOM 操作，不依赖任何框架，便于无浏览器测试。
 */
export function mountTaskPanel(root: HTMLElement, api: TaskApi): void {
  root.innerHTML = "";
  root.className = "task-panel";

  const listEl = document.createElement("ul");
  listEl.className = "task-list";
  listEl.setAttribute("data-testid", "task-list");

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "输入任务标题";
  input.className = "task-input";
  input.setAttribute("data-testid", "task-input");

  const addButton = document.createElement("button");
  addButton.textContent = "创建任务";
  addButton.className = "task-add";
  addButton.setAttribute("data-testid", "task-add");

  const errorEl = document.createElement("div");
  errorEl.className = "task-error";
  errorEl.setAttribute("data-testid", "task-error");

  const form = document.createElement("div");
  form.className = "task-form";
  form.append(input, addButton);
  root.append(form, errorEl, listEl);

  function renderItem(task: Task): HTMLElement {
    const li = document.createElement("li");
    li.className = "task-item";
    li.setAttribute("data-testid", "task-item");
    li.textContent = task.title;
    return li;
  }

  async function refresh(): Promise<void> {
    try {
      const tasks = await api.list();
      listEl.innerHTML = "";
      for (const task of tasks) listEl.append(renderItem(task));
    } catch (err) {
      errorEl.textContent = `加载任务失败: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  async function onCreate(): Promise<void> {
    errorEl.textContent = "";
    try {
      await api.create({ title: input.value });
      input.value = "";
      await refresh();
    } catch (err) {
      errorEl.textContent = err instanceof Error ? err.message : String(err);
    }
  }

  addButton.addEventListener("click", () => void onCreate());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") void onCreate();
  });

  void refresh();
}
