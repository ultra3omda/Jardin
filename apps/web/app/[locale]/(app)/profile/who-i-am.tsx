'use client';

import { useTranslations } from 'next-intl';

import type { AuthUser, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** What each role is called; those who teach have another name in a nursery. */
function useRoleName(): (role: UserRole) => string {
  const ofSchool = useSchoolTexts('fields.roles');
  const ofKlasso = useTranslations('shell.roles');
  return (role) =>
    role === 'SUPER_ADMIN' || role === 'COMMERCIAL' ? ofKlasso(role) : ofSchool(role);
}

/**
 * Who the page is about: their initials in the colour of the school, their name, and in quiet
 * ink their role, in words, and their school.
 */
export function WhoIAm({ user }: { user: AuthUser }) {
  const roleName = useRoleName();
  const school = useAuthStore((s) => s.tenant?.name);
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
  return (
    <div className="flex items-center gap-4">
      <span
        aria-hidden="true"
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl font-semibold text-primary"
      >
        {initials}
      </span>
      <div className="min-w-0">
        <p className="break-words text-lg font-semibold leading-[1.625rem] text-foreground">
          {user.firstName} {user.lastName}
        </p>
        <p className="text-sm text-muted-foreground">{roleName(user.role)}</p>
        {school && <p className="break-words text-sm text-muted-foreground">{school}</p>}
      </div>
    </div>
  );
}
