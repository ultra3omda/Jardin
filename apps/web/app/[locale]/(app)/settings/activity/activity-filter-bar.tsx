'use client';

import { useMemo } from 'react';

import { actionGroups } from '@/components/audit/action-names';
import { FormField } from '@/components/crud/form-page';
import { SelectBox } from '@/components/grades/select-box';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  listActivityPeople,
  type ActivityFilters,
  type ActivityPerson,
} from '@/lib/api/school-activity';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms, type SchoolTerms } from '@/lib/school/use-school-terms';

interface ActivityFilterBarProps {
  filters: ActivityFilters;
  onChange: (changed: Partial<ActivityFilters>) => void;
  /** Absent when there is nothing to clear. */
  onClear?: () => void;
}

export function ActivityFilterBar({ filters, onChange, onClear }: ActivityFilterBarProps) {
  return (
    <form
      aria-label="Filtres du journal"
      className="space-y-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <PersonFilter value={filters.personId} onPick={(personId) => onChange({ personId })} />
        <ActionFilter value={filters.action} onPick={(action) => onChange({ action })} />
        <FormField label="Du">
          <Input
            type="date"
            value={filters.from}
            onChange={(event) => onChange({ from: event.target.value })}
          />
        </FormField>
        <FormField label="Au">
          <Input
            type="date"
            value={filters.to}
            onChange={(event) => onChange({ to: event.target.value })}
          />
        </FormField>
      </div>
      {onClear && (
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          Effacer les filtres
        </Button>
      )}
    </form>
  );
}

interface FilterProps {
  value: string;
  onPick: (value: string) => void;
}

const kindsOf = ({ teachers }: SchoolTerms): [ActivityPerson['role'], string][] => [
  ['SCHOOL_ADMIN', 'Direction'],
  ['TEACHER', teachers],
  ['STAFF', 'Personnel'],
  ['PARENT', 'Parents'],
];

function PersonFilter({ value, onPick }: FilterProps) {
  const terms = useSchoolTerms();
  const { data, isError } = useResource(['school-activity', 'people'], listActivityPeople);
  const kinds = kindsOf(terms)
    .map(([role, label]) => ({ label, people: data?.filter((person) => person.role === role) }))
    .filter(({ people }) => people && people.length > 0);
  return (
    <FormField
      label="Personne"
      hint={isError ? "La liste des personnes n'a pas pu être chargée." : undefined}
    >
      <SelectBox value={value} onChange={(event) => onPick(event.target.value)}>
        <option value="">Tout le monde</option>
        {kinds.map(({ label, people }) => (
          <optgroup key={label} label={label}>
            {people?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </optgroup>
        ))}
      </SelectBox>
    </FormField>
  );
}

function ActionFilter({ value, onPick }: FilterProps) {
  const terms = useSchoolTerms();
  const groups = useMemo(() => actionGroups(terms), [terms]);
  return (
    <FormField label="Action">
      <SelectBox value={value} onChange={(event) => onPick(event.target.value)}>
        <option value="">Toutes les actions</option>
        {groups.map(({ label, beginning, actions }) => (
          <optgroup key={beginning} label={label}>
            {actions.length > 1 && <option value={beginning}>{label} : tout</option>}
            {actions.map(([action, name]) => (
              <option key={action} value={action}>
                {name}
              </option>
            ))}
          </optgroup>
        ))}
      </SelectBox>
    </FormField>
  );
}
