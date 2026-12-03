/** 任务面板逻辑：导出纯函数与挂载函数，便于在 happy-dom 中测试。 */

export async function api(method, path, body, fetchFn = globalThis.fetch) {
  const res = await fetchFn(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text.length > 0 ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = data && typeof data === "object" && "error" in data && typeof data.error === "string"
      ? data.error
      : `请求失败: ${res.status}`;
    throw new Error(message);
  }
  return data;
}

export function renderItem(task, documentRef = globalThis.document) {
  const li = documentRef.createElement("li");
  li.className = "task-item";
  li.setAttribute("data-testid", "task-item");

  const box = documentRef.createElement("input");
  box.type = "checkbox";
  box.checked = task.done;
  box.disabled = true;

  const title = documentRef.createElement("span");
  title.textContent = task.title;
  li.append(box, title);
  return li;
}

/**
 * 挂载到给定表单/列表。
 * 返回 ready（首次加载）与 settled()（最近一次提交的完成信号），
 * 让测试等待真实异步结果而非固定延时。
 */
export function mountTaskApp(
  { form, input, errorEl, listEl },
  fetchFn = globalThis.fetch,
  documentRef = globalThis.document,
) {
  let pending = Promise.resolve();

  async function refresh() {
    try {
      const tasks = await api("GET", "/tasks", undefined, fetchFn);
      listEl.replaceChildren(...tasks.map((t) => renderItem(t, documentRef)));
    } catch (err) {
      errorEl.textContent = `加载任务失败: ${err.message}`;
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    pending = (async () => {
      errorEl.textContent = "";
      try {
        await api("POST", "/tasks", { title: input.value }, fetchFn);
        input.value = "";
        await refresh();
      } catch (err) {
        errorEl.textContent = err.message;
      }
    })();
  });

  const ready = refresh();
  return { ready, settled: () => pending };
}

// 浏览器里自动挂载；被 import 做测试时 document 上没有 #task-form 则跳过。
if (typeof document !== "undefined" && document.getElementById("task-form")) {
  mountTaskApp({
    form: document.getElementById("task-form"),
    input: document.getElementById("task-input"),
    errorEl: document.getElementById("task-error"),
    listEl: document.getElementById("task-list"),
  });
}
