import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';
import { DIRECTORY_KEY, type DirectoryKind, type StaffUser } from './staff';

/** Written in full: a test of the API checks that every address the app calls exists. */
const PATH: Record<DirectoryKind, string> = {
  teachers: '/api/users/teachers',
  parents: '/api/users/parents',
  staff: '/api/users/staff',
};

/**
 * Every account of one kind, closed ones included: for the direction to manage them. The lists
 * people choose from use `useDirectory`, which leaves the closed ones out.
 */
export function useAccounts(kind: DirectoryKind) {
  return useQuery({
    queryKey: [...DIRECTORY_KEY(kind), 'all'],
    queryFn: () => fetchApi<{ items: StaffUser[] }>(`${PATH[kind]}?includeInactive=true`),
    select: ({ items }) => openFirst(items),
  });
}

/** Closes an account, or opens it again. Nothing it is linked to is lost. */
export function setAccountActive(
  kind: DirectoryKind,
  id: string,
  isActive: boolean,
): Promise<StaffUser> {
  return fetchApi<StaffUser>(`${PATH[kind]}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

function openFirst(accounts: readonly StaffUser[]): StaffUser[] {
  return [...accounts.filter((a) => !a.deletedAt), ...accounts.filter((a) => a.deletedAt)];
}
