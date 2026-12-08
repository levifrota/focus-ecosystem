export type TaskStatus = 'todo' | 'doing' | 'done';

export interface Task {
  title: string;
  notes?: string;
  status: TaskStatus;
  estimatePomodoros: number;
  completedPomodoros: number;
  /** Lexicographically sortable; creation time keeps new tasks last until reordering exists. */
  order: string;
  dueDate?: string | null;
  createdAt: number;
  updatedAt: number;
  completedAt?: number | null;
}

export function createTask(input: { title: string; estimatePomodoros: number }, now: number): Task {
  const title = input.title.trim().slice(0, 200);
  if (!title) throw new Error('Task title is required');
  return {
    title,
    status: 'todo',
    estimatePomodoros: Math.min(100, Math.max(0, Math.trunc(input.estimatePomodoros))),
    completedPomodoros: 0,
    order: String(now).padStart(16, '0'),
    createdAt: now,
    updatedAt: now,
  };
}

export function recordPomodoro(task: Task, now: number): Task {
  return {
    ...task,
    completedPomodoros: task.completedPomodoros + 1,
    status: task.status === 'done' ? 'done' : 'doing',
    updatedAt: now,
  };
}

export function completeTask(task: Task, now: number): Task {
  return { ...task, status: 'done', completedAt: now, updatedAt: now };
}
