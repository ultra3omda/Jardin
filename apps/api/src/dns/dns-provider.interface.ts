import { RESERVED_SLUGS } from '@ecole-saas/shared';

/** DI token for the active DnsProvider implementation. */
export const DNS_PROVIDER = Symbol('DNS_PROVIDER');

export interface DnsCnameRecord {
  id: string;
  subDomain: string;
  target: string;
  ttl: number;
}

export interface DnsProvider {
  findCname(subDomain: string): Promise<DnsCnameRecord | null>;
  upsertCname(subDomain: string, target: string, ttl?: number): Promise<DnsCnameRecord>;
  deleteCname(subDomain: string): Promise<void>;
}

/** Thrown when an operation would touch a record outside the safe CNAME-per-tenant scope. */
export class DnsGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DnsGuardError';
  }
}

const SUBDOMAIN_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Guard: a tenant subdomain must be a single safe DNS label (which leaves out
 * `@`, `_dmarc` and `_domainkey`) and never one that Klasso or its mail uses.
 * Defense in depth on top of the least-privilege OVH consumer key (DA9).
 */
export function assertSafeSubdomain(sub: string): void {
  if (RESERVED_SLUGS.has(sub)) {
    throw new DnsGuardError(`Refused: "${sub}" is a reserved/system subdomain.`);
  }
  if (!SUBDOMAIN_RE.test(sub)) {
    throw new DnsGuardError(`Refused: "${sub}" is not a valid single DNS label.`);
  }
}
