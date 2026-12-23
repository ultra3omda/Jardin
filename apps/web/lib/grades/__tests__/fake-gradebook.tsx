import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import { inLocale } from '@/components/landing/__tests__/render-in-locale';
import { fakeSchoolApi } from '@/lib/api/__tests__/fake-school-api';
import type { GradePeriod } from '@/lib/api/grade-periods';

/** Something a screen sent to be recorded. */
export interface Write {
  method: string;
  path: string;
  body: unknown;
}

type WriteAnswer = (body: never) => Response | Promise<Response>;

/** The API records what was sent, and gives this back. */
export function accepts(answer: unknown = null): () => Response {
  return () => new Response(answer === null ? '' : JSON.stringify(answer), { status: 200 });
}

/** The API refuses, with a code the web has a sentence for. */
export function refuses(status: number, code: string): () => Response {
  return () => new Response(JSON.stringify({ statusCode: status, code }), { status });
}

/**
 * A fake school API that can also be written to. `reads` are those of `fakeSchoolApi`;
 * `writes` are keyed by method and path. Gives back the paths read and what was sent.
 */
export function fakeGradebook(
  reads: Parameters<typeof fakeSchoolApi>[0],
  writes: Record<string, WriteAnswer> = {},
): { requested: string[]; sent: Write[] } {
  const requested = fakeSchoolApi(reads);
  const read = fetch;
  const sent: Write[] = [];
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    const { method = 'GET', body } = init;
    if (method === 'GET') return read(path, init);
    const content: unknown = typeof body === 'string' ? JSON.parse(body) : undefined;
    sent.push({ method, path, body: content });
    const answer = writes[`${method} ${path}`] ?? refuses(404, 'NOT_FOUND');
    return answer(content as never);
  });
  return { requested, sent };
}

/** Provider for one browser tab, in French; a failed save is tried again without waiting. */
export function gradebookTab(): (props: { children: ReactNode }) => JSX.Element {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retryDelay: 0 } },
  });
  return function GradebookTab({ children }) {
    return (
      <QueryClientProvider client={client}>{inLocale(<>{children}</>, 'fr')}</QueryClientProvider>
    );
  };
}

/** Freezes today's date, and nothing else: timers keep running. */
export function todayIs(isoDate: string): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${isoDate}T09:00:00.000Z`) });
}

/** The terms of two school years; on 10 February 2027, the second one of the year runs. */
export const TERMS: GradePeriod[] = [
  term('t1', 'Trimestre 1', '2026-2027', '2026-09-15', '2026-12-19', true),
  term('t2', 'Trimestre 2', '2026-2027', '2027-01-04', '2027-03-20'),
  term('t3', 'Trimestre 3', '2026-2027', '2027-04-05', '2027-06-30'),
  term('old', 'Trimestre 3', '2025-2026', '2026-04-06', '2026-06-30'),
];

export function term(
  id: string,
  name: string,
  schoolYear: string,
  startDate: string,
  endDate: string,
  isClosed = false,
): GradePeriod {
  return { id, name, schoolYear, startDate, endDate, isClosed };
}
