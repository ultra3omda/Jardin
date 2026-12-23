import { Injectable } from '@nestjs/common';

/**
 * Who is connected in real time, and how to hang up on them. Such a connection
 * outlives the request that opened it: without this, an account that has just
 * lost its access would go on receiving what happens at the school.
 *
 * It knows the connections of this process only, which is enough as long as a
 * single copy of the API runs.
 */
@Injectable()
export class LiveConnectionsService {
  private readonly connections = new Map<string, Set<() => void>>();

  /** Remembers a connection. Returns how to forget it once it is over. */
  add(userId: string, hangUp: () => void): () => void {
    const own = this.connections.get(userId) ?? new Set<() => void>();
    own.add(hangUp);
    this.connections.set(userId, own);
    return () => {
      own.delete(hangUp);
      if (own.size === 0 && this.connections.get(userId) === own) this.connections.delete(userId);
    };
  }

  /** Ends every connection of an account. */
  hangUpOn(userId: string): void {
    for (const hangUp of [...(this.connections.get(userId) ?? [])]) hangUp();
  }
}
