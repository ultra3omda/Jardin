import { fetchApi } from './client';
import { openSession } from '@/lib/auth/session';
import type { AuthSessionResponse } from '@/lib/auth/types';

export type DemoPersona =
  | 'admin-primary'
  | 'admin-kindergarten'
  | 'teacher-primary'
  | 'teacher-kindergarten'
  | 'parent-primary'
  | 'parent-kindergarten'
  | 'staff'
  | 'staff-kindergarten'
  | 'super-admin';

/**
 * V7-B — Auto-login a demo persona via the same NestJS endpoint web uses.
 * Same answer and same effect as login(): the session is open on return.
 */
export async function demoLogin(persona: DemoPersona): Promise<AuthSessionResponse> {
  const session = await fetchApi<AuthSessionResponse>(
    '/api/auth/demo-login',
    {
      method: 'POST',
      body: JSON.stringify({ persona }),
    },
    false,
  );
  await openSession(session);
  return session;
}
