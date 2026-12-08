import { describe, expect, it } from 'vitest';
import { completeTask, createTask, recordPomodoro, type Task } from './tasks';

const NOW = 1_700_000_000_000;

describe('createTask', () => {
  it('trims the title and clamps the estimate', () => {
    expect(createTask({ title: '  Write report ', estimatePomodoros: 3 }, NOW)).toMatchObject({
      title: 'Write report',
      estimatePomodoros: 3,
      completedPomodoros: 0,
      status: 'todo',
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(createTask({ title: 'x', estimatePomodoros: -2 }, NOW).estimatePomodoros).toBe(0);
    expect(createTask({ title: 'x', estimatePomodoros: 500 }, NOW).estimatePomodoros).toBe(100);
  });

  it('rejects empty titles', () => {
    expect(() => createTask({ title: '   ', estimatePomodoros: 1 }, NOW)).toThrow();
  });

  it('orders tasks by creation time so new tasks sort last', () => {
    const a = createTask({ title: 'a', estimatePomodoros: 1 }, NOW);
    const b = createTask({ title: 'b', estimatePomodoros: 1 }, NOW + 1);
    expect(a.order < b.order).toBe(true);
  });
});

describe('recordPomodoro / completeTask', () => {
  const task: Task = createTask({ title: 'a', estimatePomodoros: 2 }, NOW);

  it('moves a todo task to doing and counts the pomodoro', () => {
    const next = recordPomodoro(task, NOW + 1);
    expect(next).toMatchObject({ completedPomodoros: 1, status: 'doing', updatedAt: NOW + 1 });
  });

  it('does not reopen a finished task', () => {
    const done = completeTask(task, NOW + 1);
    expect(recordPomodoro(done, NOW + 2).status).toBe('done');
  });

  it('marks tasks done with a completion time', () => {
    expect(completeTask(task, NOW + 5)).toMatchObject({ status: 'done', completedAt: NOW + 5 });
  });
});
