import { adminRequest } from './admin-client';
import { withQuery } from './query-string';

const PAGE_SIZE = 25;

export interface AuditEntry {
  id: string;
  action: string;
  resource: string;
  /** The school it was about, whoever did it. */
  tenantId: string | null;
  tenantSlug: string | null;
  tenantName: string | null;
  /** Done in a school of demonstration, open to the public. */
  isDemo: boolean;
  userId: string | null;
  userEmail: string | null;
  ip: string | null;
  metadata: Record<string, unknown>;
  /** How long the lists that the API shortened were, by the way to them. */
  listLengths: Record<string, number>;
  createdAt: string;
}

export interface AuditListResponse {
  items: AuditEntry[];
  total: number;
  page: number;
  pageSize: number;
}

/** Empty for what is not asked. */
export interface AuditFilters {
  action: string;
  /** Words of the name or of the address of whoever did it. */
  actor: string;
  tenantId: string;
  /** `YYYY-MM-DD`; the last day is included. */
  from: string;
  to: string;
  includeDemo: '' | 'true';
}

export const listAudit = (
  token: string,
  { actor, action, ...query }: AuditFilters & { page: number },
) =>
  adminRequest<AuditListResponse>(
    withQuery('/audit', {
      ...query,
      actor: actor.trim(),
      action: action.trim(),
      pageSize: PAGE_SIZE,
    }),
    token,
  );
