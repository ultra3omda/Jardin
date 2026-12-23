import { describeChanges, type AuditEvent } from '../../common/audit/audit-trail.service';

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
 * Names of the fields whose content really changes. A field left empty is not
 * one of them: forms send an empty text where nothing was ever written.
 */
export function changedFields(before: object, changes: object): string[] {
  const from: Record<string, unknown> = { ...before };
  const to: Record<string, unknown> = { ...changes };
  const hide = Object.keys(to).filter((field) => !(isEmpty(from[field]) && isEmpty(to[field])));
  return describeChanges(from, to, { show: [], hide }).fields;
}
