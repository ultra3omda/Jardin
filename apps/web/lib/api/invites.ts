import type { UserRole } from '@/lib/auth/types';

import { apiPostPublic } from './http';

export interface InviteLookup {
  /** The invitation leads into a school that exists: there is none to create. */
  bound: boolean;
  organizationName: string | null;
  /** The only address that may answer, when the invitation was sent to one. */
  invitedEmail: string | null;
  intendedRole: UserRole;
}

/** What an invitation opens. Looking does not use it up. */
export async function lookupInvite(token: string): Promise<InviteLookup> {
  return apiPostPublic('/api/auth/invites/lookup', { token });
}
