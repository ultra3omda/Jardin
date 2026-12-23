import type { RelationType } from '@/lib/api/parent-relations';

/** Who somebody is to the child. */
export const RELATION_LABELS: Record<RelationType, string> = {
  MOTHER: 'Mère',
  FATHER: 'Père',
  LEGAL_GUARDIAN: 'Tuteur légal',
  OTHER: 'Autre',
};

/** The `<option>`s of a `<select>` that asks it. */
export function RelationOptions() {
  return (
    <>
      {Object.entries(RELATION_LABELS).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </>
  );
}
