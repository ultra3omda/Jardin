/** Stands in for the push service, and keeps what it was asked to show on the phones. */
import { vi } from 'vitest';

const PUSH_HOST = 'exp.host';

export interface ShownPush {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

/** To be called before the API starts; `vi.unstubAllGlobals()` puts everything back. */
export function watchPhones(): ShownPush[] {
  const shown: ShownPush[] = [];
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string | URL, init?: RequestInit) => {
    if (new URL(url).host !== PUSH_HOST) return realFetch(url, init);
    shown.push(...(JSON.parse(String(init?.body)) as ShownPush[]));
    return Promise.resolve(Response.json({ data: [{ status: 'ok', id: 'push-1' }] }));
  });
  return shown;
}

let phones = 0;

/** The token of a phone of its own. */
export function phoneToken(): string {
  phones += 1;
  return `ExponentPushToken[${Date.now().toString(36)}-${phones}]`;
}
