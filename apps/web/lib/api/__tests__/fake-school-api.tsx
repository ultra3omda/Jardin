import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { UserRole } from '@/lib/auth/types';

/** What the API answers for one path: a body, or `refuse(status, body)`. */
type Answer = (url: URL, init?: RequestInit) => unknown;

class Refusal {
  constructor(
    readonly status: number,
    readonly body: object,
  ) {}
}

/** Makes a route answer an error, like the real API would: `refuse(409, { code: 'INVOICE_CANCELLED' })`. */
export function refuse(status: number, body: object = {}): Refusal {
  return new Refusal(status, body);
}

/**
 * Replaces the network with a fake school API, so that a test follows a screen
 * from the request to what is displayed. Keys are paths without query string; an
 * unknown path answers 404 and `null` an empty body, like the real API. Returns
 * the requested URLs.
 */
export function fakeSchoolApi(routes: Record<string, Answer>): string[] {
  const requested: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      requested.push(input);
      const url = new URL(input, 'http://school.test');
      const route = routes[url.pathname];
      const answer = route ? await route(url, init) : refuse(404);
      if (answer instanceof Refusal) {
        return new Response(JSON.stringify(answer.body), { status: answer.status });
      }
      return new Response(answer === null ? '' : JSON.stringify(answer), { status: 200 });
    }),
  );
  return requested;
}

/** The paginated pupil list, as strict as the real one: only known parameters, 100 rows at most. */
export function paginatedStudents(items: unknown[]): Answer {
  const known = ['page', 'pageSize', 'search', 'classroom', 'classId'];
  const largestPage = 100;
  return ({ searchParams }) => {
    const isUnknown = [...searchParams.keys()].some((key) => !known.includes(key));
    if (isUnknown || Number(searchParams.get('pageSize') ?? 1) > largestPage) return refuse(400);
    return { items, total: items.length, page: 1, pageSize: largestPage };
  };
}

/** One pupil of the directory. */
export function pupil(id: string, firstName: string, lastName: string, classId = 'c1') {
  return { id, firstName, lastName, classId, className: `Classe ${classId}`, photoUrl: null };
}

export function signIn(role: UserRole, id = `user-${role}`): void {
  useAuthStore.setState({
    accessToken: `token-${id}`,
    isHydrated: true,
    user: {
      id,
      tenantId: 't1',
      email: `${id}@school.test`,
      firstName: 'Test',
      lastName: role,
      role,
      locale: 'fr',
    },
  });
}

export function signOut(): void {
  useAuthStore.getState().clear();
}

/** Ends a test: unmounts the screen first, so that it does not react to the session closing. */
export function closeSchool(): void {
  cleanup();
  signOut();
  vi.unstubAllGlobals();
}

/** Provider for one browser tab: everything rendered with it shares the same cache. */
export function browserTab(): (props: { children: ReactNode }) => JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function BrowserTab({ children }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
