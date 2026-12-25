'use client';

import { useTranslations } from 'next-intl';

import { actionGroups } from '@/components/audit/action-names';
import { FormField } from '@/components/crud/form-page';
import { SelectBox } from '@/components/grades/select-box';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listActivityPeople, type ActivityFilters } from '@/lib/api/school-activity';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';

const KINDS = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'] as const;

interface ActivityFilterBarProps {
  filters: ActivityFilters;
  onChange: (changed: Partial<ActivityFilters>) => void;
  /** Absent when there is nothing to clear. */
  onClear?: () => void;
}

export function ActivityFilterBar({ filters, onChange, onClear }: ActivityFilterBarProps) {
  const t = useSchoolTexts('activityJournal');
  const tFields = useTranslations('fields');
  return (
    <form
      aria-label={t('filters')}
      className="space-y-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <PersonFilter value={filters.personId} onPick={(personId) => onChange({ personId })} />
        <ActionFilter value={filters.action} onPick={(action) => onChange({ action })} />
        <FormField label={tFields('fromDay')}>
          <Input
            type="date"
            value={filters.from}
            onChange={(event) => onChange({ from: event.target.value })}
          />
        </FormField>
        <FormField label={tFields('toDay')}>
          <Input
            type="date"
            value={filters.to}
            onChange={(event) => onChange({ to: event.target.value })}
          />
        </FormField>
      </div>
      {onClear && (
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          {t('clearFilters')}
        </Button>
      )}
    </form>
  );
}

interface FilterProps {
  value: string;
  onPick: (value: string) => void;
}

function PersonFilter({ value, onPick }: FilterProps) {
  const t = useSchoolTexts('activityJournal');
  const { data = [], isError } = useResource(['school-activity', 'people'], listActivityPeople);
  const kinds = KINDS.map((role) => ({
    role,
    people: data.filter((person) => person.role === role),
  })).filter(({ people }) => people.length > 0);
  return (
    <FormField label={t('person')} hint={isError ? t('peopleNotLoaded') : undefined}>
      <SelectBox value={value} onChange={(event) => onPick(event.target.value)}>
        <option value="">{t('everybody')}</option>
        {kinds.map(({ role, people }) => (
          <optgroup key={role} label={t(`people.${role}`)}>
            {people.map(({ id, name }) => (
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
  const t = useSchoolTexts('activityJournal');
  const isNursery = useIsKindergarten();
  return (
    <FormField label={t('action')}>
      <SelectBox value={value} onChange={(event) => onPick(event.target.value)}>
        <option value="">{t('allActions')}</option>
        {actionGroups(t, isNursery).map(({ label, beginning, actions }) => (
          <optgroup key={beginning} label={label}>
            {actions.length > 1 && (
              <option value={beginning}>{t('allOf', { subject: label })}</option>
            )}
            {actions.map(({ action, name }) => (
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
