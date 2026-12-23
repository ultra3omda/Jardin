import { describe, expect, it } from 'vitest';

import { WorkQueue } from './work-queue';

interface OpenTask {
  task: () => Promise<string>;
  end: () => void;
  hasStarted: boolean;
}

/** A task that lasts until the test ends it. */
function openTask(result: string): OpenTask {
  let finish = (): void => undefined;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const open: OpenTask = {
    hasStarted: false,
    end: () => finish(),
    task: async () => {
      open.hasStarted = true;
      await finished;
      return result;
    },
  };
  return open;
}

const aMoment = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

describe('WorkQueue', () => {
  it('runs no more tasks at once than it was told, in the order they came', async () => {
    const queue = new WorkQueue(2);
    const tasks = ['a', 'b', 'c', 'd'].map(openTask);
    const results = tasks.map(({ task }) => queue.run(task));

    await aMoment();
    expect(tasks.map(({ hasStarted }) => hasStarted)).toEqual([true, true, false, false]);

    tasks[1]!.end();
    await aMoment();
    expect(tasks.map(({ hasStarted }) => hasStarted)).toEqual([true, true, true, false]);

    tasks.forEach(({ end }) => end());
    expect(await Promise.all(results)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('goes on after a task that fails', async () => {
    const queue = new WorkQueue(1);
    const failed = queue.run(() => Promise.reject(new Error('non')));
    const next = queue.run(() => Promise.resolve('oui'));

    await expect(failed).rejects.toThrow('non');
    expect(await next).toBe('oui');
  });

  it('tells how many tasks wait for their turn', async () => {
    const queue = new WorkQueue(1);
    const tasks = ['a', 'b', 'c'].map(openTask);
    const results = tasks.map(({ task }) => queue.run(task));

    expect(queue.waiting).toBe(2);
    tasks.forEach(({ end }) => end());
    await Promise.all(results);
    expect(queue.waiting).toBe(0);
  });
});
