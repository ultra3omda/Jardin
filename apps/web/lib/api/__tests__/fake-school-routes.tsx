import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { TenantType } from '@/lib/auth/types';
import fr from '@/messages/fr/index';

import { browserTab } from './fake-school-api';

/** One request a screen sent to the API. */
export interface SentRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  /** The parsed JSON body, or the form or the file as it was sent. */
  body: unknown;
}

type Answer = (request: SentRequest) => unknown;

class CodedRefusal {
  constructor(
    readonly status: number,
    readonly body: { code: string },
  ) {}
}

/** Makes a route refuse and say why, with the code of the real API. */
export function refuseWith(
  status: number,
  code: string,
  /** The words of the server, or what it sends beside the code. */
  said?: string | object,
): CodedRefusal {
  return new CodedRefusal(status, {
    code,
    ...(typeof said === 'string' ? { message: said } : said),
  });
}

/**
 * Like `fakeSchoolApi`, for the screens that write: the keys are `METHOD /path`, a route sees
 * what it is sent and can refuse with a code. Returns every request in the order they left.
 */
export function fakeSchoolRoutes(routes: Record<string, Answer>): SentRequest[] {
  const sent: SentRequest[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://school.test');
      const request: SentRequest = {
        method: init?.method ?? 'GET',
        path: url.host === 'school.test' ? url.pathname : `${url.origin}${url.pathname}`,
        query: url.searchParams,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
      };
      sent.push(request);
      return toResponse(await routes[`${request.method} ${request.path}`]?.(request));
    }),
  );
  return sent;
}

/** `undefined` for an unknown route, `null` for an empty body, like the real API. */
function toResponse(answer: unknown): Response {
  if (answer === undefined) return new Response('{}', { status: 404 });
  if (answer instanceof CodedRefusal) {
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  }
  return new Response(answer === null ? '' : JSON.stringify(answer), { status: 200 });
}

/** Puts the person who is signed in in a nursery, or in a primary school: the words differ. */
export function inSchoolOf(type: TenantType): void {
  useAuthStore.setState({
    tenant: {
      id: 't1',
      name: 'École du test',
      slug: 'ecole-du-test',
      type,
      locale: 'fr',
      timezone: 'Africa/Tunis',
      brand: {},
    },
  });
}

/** `browserTab`, with the texts of the interface in French. */
export function frenchTab(): (props: { children: ReactNode }) => JSX.Element {
  const Tab = browserTab();
  return function FrenchTab({ children }) {
    return (
      <NextIntlClientProvider locale="fr" messages={fr}>
        <Tab>{children}</Tab>
      </NextIntlClientProvider>
    );
  };
}
