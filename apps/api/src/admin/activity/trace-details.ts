import type { AuditLog, Prisma } from '@prisma/client';

/** An import writes one item per line of its file: a page of the journal would weigh megabytes. */
const LIST_LIMIT = 30;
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

/** What the staff file writes about pay, in the traces of `contract` and `payslip`. */
const ABOUT_PAY = ['contract', 'payslip'];
const PAY_DETAILS = [
  'baseSalary',
  'grossSalary',
  'totalDeductions',
  'netSalary',
  'netBefore',
  'netAfter',
  'component',
  'components',
  'reason',
  'endReason',
];

/** The legal file of an employee: that it changed is told, nothing of what it says. */
const ABOUT_A_PERSON = ['employee_file'];

/**
 * What a trace says to the platform: who did what, and when. What people of a school earn, and
 * what it knows of them, is for that school alone: it is left out as the trace is read, old ones
 * included.
 */
export function detailsForPlatform({
  resource,
  metadata,
}: Pick<AuditLog, 'resource' | 'metadata'>): TraceDetails {
  if (resource && ABOUT_A_PERSON.includes(resource)) {
    const { values: _values, ...told } = asObject(metadata);
    return shortenLists(told);
  }
  if (!resource || !ABOUT_PAY.includes(resource)) return shortenLists(metadata);
  const { values, ...details } = withoutPay(asObject(metadata));
  return shortenLists({ ...details, ...(values && { values: withoutPay(asObject(values)) }) });
}

const withoutPay = (details: Prisma.JsonObject): Prisma.JsonObject =>
  Object.fromEntries(Object.entries(details).filter(([key]) => !PAY_DETAILS.includes(key)));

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
