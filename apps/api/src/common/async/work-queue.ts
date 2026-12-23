/**
 * Runs tasks a few at a time, in the order they came. One queue shared by the
 * whole process keeps some work from taking all the memory or all the
 * processor when many people ask for it at once.
 */
export class WorkQueue {
  private readonly turns: Array<() => void> = [];
  private running = 0;

  constructor(private readonly atOnce: number) {}

  /** How many tasks have not started yet. */
  get waiting(): number {
    return this.turns.length;
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.running < this.atOnce) this.running += 1;
    // The task that ends gives its place: the number of running ones is the same.
    else await new Promise<void>((begin) => this.turns.push(begin));

    try {
      return await task();
    } finally {
      const next = this.turns.shift();
      if (next) next();
      else this.running -= 1;
    }
  }
}
