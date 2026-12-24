import {
  describeChanges,
  type AuditChanges,
  type AuditEvent,
} from '../../common/audit/audit-trail.service';

/** The entries that say something of a pupil's health, diets included. */
type HealthEntity = 'health_record' | 'infirmary_visit' | 'vaccination' | 'meal_plan';

interface TraceDetails {
  /** Whose name the entry carried until then: it stays there when somebody else edits it. */
  previousAuthorId?: string;
  fields?: string[];
}

/** What the audit log keeps of an entry: whose it is and which fields, never their content. */
export function healthEvent(
  entity: HealthEntity,
  what: 'created' | 'updated' | 'deleted',
  entry: { id: string; studentId: string },
  details: TraceDetails,
): AuditEvent {
  return {
    action: `${entity}.${what}`,
    resource: entity,
    metadata: { recordId: entry.id, studentId: entry.studentId, ...details },
  };
}

const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === '';

/**
 * What really changes: the names of the fields, and the values of those in
 * `show` only. A field left empty is not a change: forms send an empty text
 * where nothing was ever written.
 */
export function realChanges(before: object, changes: object, show: string[] = []): AuditChanges {
  const from: Record<string, unknown> = { ...before };
  const to: Record<string, unknown> = { ...changes };
  const filled = Object.keys(to).filter((field) => !(isEmpty(from[field]) && isEmpty(to[field])));
  return describeChanges(from, to, {
    show: filled.filter((field) => show.includes(field)),
    hide: filled.filter((field) => !show.includes(field)),
  });
}

/** Names of the fields whose content really changes. */
export const changedFields = (before: object, changes: object): string[] =>
  realChanges(before, changes).fields;
