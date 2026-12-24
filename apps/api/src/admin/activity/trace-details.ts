import type { AuditLog, Prisma } from '@prisma/client';

/** An import writes one item per line of its file: a page of the journal would weigh megabytes. */
const LIST_LIMIT = 20;
/** The only details of a sign-in for a school: others speak of the person's accounts elsewhere. */
const SIGN_IN_DETAILS = ['email', 'reason'];
const ID = /^[a-z][a-z0-9]{23}$/;

export interface TraceDetails {
  details: Prisma.JsonObject;
  /** How long the shortened lists were, by the way to them: `studentIds`, `moves.0.studentIds`. */
  listLengths: Record<string, number>;
}

/** What a trace says, as its school may read it. */
export function detailsForSchool({
  action,
  metadata,
}: Pick<AuditLog, 'action' | 'metadata'>): TraceDetails {
  const isSignIn = action.startsWith('auth.');
  const kept = Object.entries(asObject(metadata)).filter(
    ([key]) => !isSignIn || SIGN_IN_DETAILS.includes(key),
  );
  return shortenLists(Object.fromEntries(kept));
}

export function shortenLists(metadata: Prisma.JsonValue): TraceDetails {
  const listLengths: Record<string, number> = {};
  const shorten = (value: Prisma.JsonValue | undefined, path: string[]): Prisma.JsonValue => {
    if (Array.isArray(value)) {
      if (value.length > LIST_LIMIT) listLengths[path.join('.')] = value.length;
      return value.slice(0, LIST_LIMIT).map((item, index) => shorten(item, [...path, `${index}`]));
    }
    if (value === null || typeof value !== 'object') return value ?? null;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, shorten(item, [...path, key])]),
    );
  };
  return { details: asObject(shorten(metadata, [])), listLengths };
}

/** Every id that a trace mentions, wherever it stands. */
export function idsIn(value: Prisma.JsonValue | undefined): string[] {
  if (typeof value === 'string') return ID.test(value) ? [value] : [];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(idsIn);
}

function asObject(value: Prisma.JsonValue): Prisma.JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
