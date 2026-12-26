'use client';

import { useTranslations } from 'next-intl';

import { FormField } from '@/components/crud/form-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { AuditFilters } from '@/lib/api/admin-audit';
import { listTenants } from '@/lib/api/admin-tenants';
import { useResource } from '@/lib/hooks/use-resource';

interface AuditFilterBarProps {
  filters: AuditFilters;
  onChange: (changed: Partial<AuditFilters>) => void;
}

export function AuditFilterBar({ filters, onChange }: AuditFilterBarProps) {
  const t = useTranslations('activityJournal');
  const tFields = useTranslations('fields');
  const schools = useResource(['admin', 'tenants', 'options'], listTenants);
  /** The attributes of the field that holds a filter. */
  const field = (name: keyof AuditFilters) => ({
    value: filters[name],
    onChange: ({ target }: { target: { value: string } }) => onChange({ [name]: target.value }),
  });
  return (
    <form
      aria-label={t('platform.filters')}
      className="space-y-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <FormField label={t('action')}>
          <Input {...field('action')} placeholder="admin.tenant" dir="ltr" lang="en" />
        </FormField>
        <FormField label={t('person')}>
          <Input {...field('actor')} placeholder={t('platform.nameOrAddress')} />
        </FormField>
        <FormField
          label={t('platform.school')}
          hint={schools.isError ? t('platform.schoolsNotLoaded') : undefined}
        >
          <Select {...field('tenantId')}>
            <option value="">{t('platform.allSchools')}</option>
            {schools.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={tFields('fromDay')}>
          <Input type="date" {...field('from')} />
        </FormField>
        <FormField label={tFields('toDay')}>
          <Input type="date" {...field('to')} />
        </FormField>
      </div>
      <label className="flex min-h-11 w-fit items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          className="h-5 w-5 rounded-sm accent-primary"
          checked={filters.includeDemo === 'true'}
          onChange={({ target }) => onChange({ includeDemo: target.checked ? 'true' : '' })}
        />
        {t('platform.withDemo')}
      </label>
    </form>
  );
}
