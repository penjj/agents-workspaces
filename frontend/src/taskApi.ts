export interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
}

export type TaskDraft = { title: string };

export interface TaskApi {
  list(): Promise<Task[]>;
  create(draft: TaskDraft): Promise<Task>;
}

/** 基于 fetch 的后端 API 客户端；错误路径抛出携带后端 error 信息的异常。 */
export function createTaskApi(baseUrl: string): TaskApi {
  async function request(method: string, path: string, body?: unknown): Promise<unknown> {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const json: unknown = text.length > 0 ? JSON.parse(text) : null;
    if (!res.ok) {
      const msg = typeof json === "object" && json !== null && "error" in json && typeof json.error === "string"
        ? json.error
        : `请求失败: ${res.status}`;
      throw new Error(msg);
    }
    return json;
  }

  function assertTask(value: unknown): Task {
    if (typeof value !== "object" || value === null) throw new Error("任务对象格式错误");
    const t = value as Record<string, unknown>;
    if (typeof t.id !== "number" || typeof t.title !== "string" || typeof t.done !== "boolean")
      throw new Error(`任务字段契约不符: ${JSON.stringify(value)}`);
    return { id: t.id, title: t.title, done: t.done, createdAt: String(t.createdAt) };
  }

  return {
    async list() {
      const json = await request("GET", "/tasks");
      if (!Array.isArray(json)) throw new Error("任务列表格式错误");
      return json.map(assertTask);
    },
    async create(draft) {
      const json = await request("POST", "/tasks", { title: draft.title });
      return assertTask(json);
    },
  };
}
