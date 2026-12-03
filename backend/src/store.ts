export interface Task {
  id: number;
  title: string;
  done: boolean;
  createdAt: string;
}

/** 内存任务表：进程重启即清空；id 单调递增。 */
export class TaskStore {
  private tasks: Task[] = [];
  private nextId = 1;

  list(): Task[] {
    return this.tasks.map((t) => ({ ...t }));
  }

  create(title: string): Task {
    const task: Task = {
      id: this.nextId++,
      title,
      done: false,
      createdAt: new Date().toISOString(),
    };
    this.tasks.push(task);
    return { ...task };
  }

  clear(): void {
    this.tasks = [];
    this.nextId = 1;
  }
}
