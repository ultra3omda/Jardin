import { setAccessToken } from '@/lib/api/client';
import { useAuthStore } from '@/lib/auth/store';
import type { AuthTenant, UserRole } from '@/lib/auth/types';
import { SCHOOL } from '@/lib/test-utils/sessions';

/** What the API answers for one route, at once or later: a body, or `refuse(status)`. */
type Answer = (url: URL, body: unknown) => unknown;

class Refusal {
  constructor(
    readonly status: number,
    readonly body: object,
  ) {}
}

/** Makes a route answer an error, like the real API would, with its reason if there is one. */
export function refuse(status: number, body: object = {}): Refusal {
  return new Refusal(status, body);
}

export interface ApiCall {
  /** Method and path, as in the routes: `POST /api/students`. */
  route: string;
  body: unknown;
}

/**
 * Replaces the network with a fake school API, so that a test follows a screen
 * from the request to what is displayed. Keys are `METHOD /path` without query
 * string; an unknown route answers 404, like the real API. Returns the calls.
 */
export function fakeSchoolApi(routes: Record<string, Answer>): ApiCall[] {
  const calls: ApiCall[] = [];
  global.fetch = jest.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const route = `${init.method ?? 'GET'} ${url.pathname}`;
    // A file goes as it is, to the storage.
    const body: unknown =
      typeof init.body === 'string' ? JSON.parse(init.body) : (init.body ?? undefined);
    calls.push({ route, body });
    const answer = (await routes[route]?.(url, body)) ?? refuse(404);
    return answer instanceof Refusal
      ? new Response(JSON.stringify(answer.body), { status: answer.status })
      : new Response(JSON.stringify(answer), { status: 200 });
  }) as unknown as typeof fetch;
  return calls;
}

const LARGEST_PAGE = 100;

/** The paginated pupil list, as strict as the real one: 100 rows at most, in name order. */
export function paginatedStudents(students: { firstName: string; lastName: string }[]): Answer {
  return ({ searchParams }) => {
    const pageSize = Number(searchParams.get('pageSize') ?? 20);
    if (pageSize > LARGEST_PAGE) return refuse(400);
    const words = (searchParams.get('search') ?? '').toLowerCase().split(' ');
    const rows = students
      .filter((s) => words.every((w) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(w)))
      .map((s) => ({ ...s, classroom: 'CP-A', class: null, parentEmail: '' }));
    return { items: rows.slice(0, pageSize), total: rows.length, page: 1, pageSize };
  };
}

/** One pupil of the directory. */
export function pupil(id: string, firstName: string, lastName: string, className = 'CP-A') {
  return { id, firstName, lastName, classId: `class-${className}`, className, photoUrl: null };
}

/** A school of 600 pupils, in name order: Ali Zouari comes last. */
export const LARGE_SCHOOL = [
  ...Array.from({ length: 599 }, (_, i) => pupil(`p${i}`, 'Amine', `Ben ${1000 + i}`)),
  pupil('zouari', 'Ali', 'Zouari', 'CM2-B'),
];

/** Both ways to ask for the pupils of a school. */
export function pupilRoutes(students: ReturnType<typeof pupil>[]): Record<string, Answer> {
  return {
    'GET /api/students': paginatedStudents(students),
    'GET /api/students/directory': () => ({ items: students, total: students.length }),
  };
}

/** Signs in to a primary school of Tunis, or to the school described: `null` for Klasso's own team. */
export function signIn(role: UserRole, school: Partial<AuthTenant> | null = {}): void {
  setAccessToken('token');
  useAuthStore.setState({
    accessToken: 'token',
    user: {
      id: `user-${role}`,
      email: `${role}@school.test`,
      firstName: 'Test',
      lastName: role,
      role,
      tenantId: school && 't1',
      locale: 'fr',
    },
    tenant: school && { ...SCHOOL, ...school },
    isHydrated: true,
  });
}
