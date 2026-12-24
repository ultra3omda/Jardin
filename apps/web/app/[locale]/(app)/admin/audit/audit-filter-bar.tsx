'use client';

import { FormField } from '@/components/crud/form-page';
import { SelectBox } from '@/components/grades/select-box';
import { Input } from '@/components/ui/input';
import type { AuditFilters } from '@/lib/api/admin-audit';
import { listTenants } from '@/lib/api/admin-tenants';
import { useResource } from '@/lib/hooks/use-resource';

interface AuditFilterBarProps {
  filters: AuditFilters;
  onChange: (changed: Partial<AuditFilters>) => void;
}

export function AuditFilterBar({ filters, onChange }: AuditFilterBarProps) {
  const schools = useResource(['admin', 'tenants', 'options'], listTenants);
  /** The attributes of the field that holds a filter. */
  const field = (name: keyof AuditFilters) => ({
    value: filters[name],
    onChange: ({ target }: { target: { value: string } }) => onChange({ [name]: target.value }),
  });
  return (
    <form
      aria-label="Filtres du journal d'audit"
      className="space-y-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <FormField label="Action">
          <Input {...field('action')} placeholder="admin.tenant" dir="ltr" />
        </FormField>
        <FormField label="Personne">
          <Input {...field('actor')} placeholder="Nom ou adresse" />
        </FormField>
        <FormField
          label="École"
          hint={schools.isError ? "La liste des écoles n'a pas pu être chargée." : undefined}
        >
          <SelectBox {...field('tenantId')}>
            <option value="">Toutes</option>
            {schools.data?.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectBox>
        </FormField>
        <FormField label="Du">
          <Input type="date" {...field('from')} />
        </FormField>
        <FormField label="Au">
          <Input type="date" {...field('to')} />
        </FormField>
      </div>
      <label className="flex w-fit items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={filters.includeDemo === 'true'}
          onChange={({ target }) => onChange({ includeDemo: target.checked ? 'true' : '' })}
        />
        Montrer aussi les écoles de démonstration
      </label>
    </form>
  );
}
