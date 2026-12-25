import { useAuthStore } from '@/lib/auth/store';

/** The direction and the teachers take the roll call. The rest of the team reads it: the API refuses their marks. */
export const useTakesRollCall = (): boolean =>
  useAuthStore(({ user }) => user?.role === 'SCHOOL_ADMIN' || user?.role === 'TEACHER');
