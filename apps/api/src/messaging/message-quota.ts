const WINDOW_MS = 60_000;
export const MESSAGES_PER_MINUTE = 30;

/**
 * How many messages a person may still write. Each one can become a mail and a
 * push: a script writing without end would use up what every school shares.
 */
export class MessageQuota {
  private readonly sentAt = new Map<string, number[]>();

  /** Counts one more message. Returns whether it may be sent. */
  take(userId: string): boolean {
    const now = Date.now();
    const recent = (this.sentAt.get(userId) ?? []).filter((at) => at > now - WINDOW_MS);
    const isAllowed = recent.length < MESSAGES_PER_MINUTE;
    this.sentAt.set(userId, isAllowed ? [...recent, now] : recent);
    return isAllowed;
  }
}
