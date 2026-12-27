'use client';

import { Eye, EyeOff, Tags } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { FilterSelect } from '@/components/crud/filter-select';
import { Button } from '@/components/ui/button';
import { WIDE_ONLY } from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { updateFeeType, useFeeTypes, useFeeWrite, type FeeType } from '@/lib/api/fees';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

import { NameCell, YearInText } from '../_components/fee-cells';
import { FeePage } from '../_components/fee-page';
import { FeeTypeWindow } from './create-fee-type-modal';
import { RemoveFeeWindow } from './remove-fee-window';

/** G2 — What the school asks the families to pay, year after year. */
export function FeeTypesClient() {
  const t = useTranslations('fees');
  const [isCreating, setIsCreating] = useState(false);
  return (
    <FeePage
      title={t('title')}
      intro={t('intro')}
      action={<Button onClick={() => setIsCreating(true)}>{t('new')}</Button>}
    >
      <Catalogue onNew={() => setIsCreating(true)} />
      {isCreating && <FeeTypeWindow onClose={() => setIsCreating(false)} />}
    </FeePage>
  );
}

function Catalogue({ onNew }: { onNew: () => void }) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const { data: fees, isLoading, isError, refetch } = useFeeTypes();
  const [year, setYear] = useState('');
  const [editing, setEditing] = useState<FeeType | null>(null);
  const [removing, setRemoving] = useState<FeeType | null>(null);

  if (isLoading) return <TableSkeleton rows={5} cols={6} />;
  if (isError || !fees) return <ErrorRetry message={t('notLoaded')} onRetry={refetch} />;
  if (fees.length === 0) {
    return (
      <EmptyState
        icon={<Tags className="h-8 w-8" />}
        title={t('none')}
        description={t('noneText')}
        action={{ label: t('new'), onClick: onNew }}
      />
    );
  }

  const years = [...new Set(fees.map(({ schoolYear }) => schoolYear))];
  const shown = years.includes(year) ? fees.filter(({ schoolYear }) => schoolYear === year) : fees;
  return (
    <div className="space-y-4">
      {years.length > 1 && (
        <FilterSelect
          label={tField('schoolYear')}
          value={year}
          all={t('allYears')}
          options={Object.fromEntries(years.map((each) => [each, each]))}
          onChange={setYear}
        />
      )}
      <FeeRows fees={shown} onEdit={setEditing} onRemove={setRemoving} />
      {editing && <FeeTypeWindow fee={editing} onClose={() => setEditing(null)} />}
      {removing && <RemoveFeeWindow fee={removing} onClose={() => setRemoving(null)} />}
    </div>
  );
}

interface RowActions {
  onEdit: (fee: FeeType) => void;
  onRemove: (fee: FeeType) => void;
}

function FeeRows({ fees, ...actions }: { fees: FeeType[] } & RowActions) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [
    { name: tField('name') },
    { name: tField('category'), className: WIDE_ONLY },
    { name: t('amount') },
    { name: tField('level'), className: WIDE_ONLY },
    { name: tField('students'), isNumber: true, className: WIDE_ONLY },
    { name: tCommon('actions'), isActions: true },
  ];
  return (
    <DataTable label={t('title')} columns={columns}>
      {fees.map((fee) => (
        <FeeRow key={fee.id} fee={fee} {...actions} />
      ))}
    </DataTable>
  );
}

function FeeRow({ fee, onEdit, onRemove }: { fee: FeeType } & RowActions) {
  const t = useSchoolTexts('fees');
  const tStudents = useSchoolTexts('students');
  const { list, money, number } = useFormats();
  const category = t(`categories.${fee.category}`);
  const level = fee.level ?? t('everyLevel');
  const { isPending, toggle } = useOffered(fee);
  return (
    <DataRow>
      <NameCell
        name={fee.name}
        detail={<YearInText year={fee.schoolYear} />}
        state={!fee.active && t('inactive')}
        under={list([category, level, tStudents('count', { count: fee.assignedCount })])}
      />
      <DataCell className={WIDE_ONLY}>{category}</DataCell>
      <DataCell className="tabular-nums">
        {t(`amountPer.${fee.recurrence}`, { amount: money(fee.defaultAmount) })}
      </DataCell>
      <DataCell className={WIDE_ONLY}>{level}</DataCell>
      <DataCell isNumber className={WIDE_ONLY}>
        {number(fee.assignedCount)}
      </DataCell>
      <DataCell className="py-0.5 text-end">
        <EditMenu
          name={fee.name}
          onEdit={() => onEdit(fee)}
          others={[
            {
              label: t(fee.active ? 'disable' : 'enable'),
              icon: fee.active ? EyeOff : Eye,
              onSelect: toggle,
              isDisabled: isPending,
            },
          ]}
          onDelete={() => onRemove(fee)}
        />
      </DataCell>
    </DataRow>
  );
}

/** Offers a fee when one is assigned, or no longer: nobody owes less for that. */
function useOffered({ id, active }: FeeType) {
  const t = useTranslations('fees');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { mutate, isPending } = useFeeWrite((token, isOffered: boolean) =>
    updateFeeType(token, id, { active: isOffered }),
  );
  const toggle = () =>
    mutate(!active, {
      onSuccess: () => toast.success(t(active ? 'disabled' : 'enabled')),
      onError: (error) => toast.error(errorMessage(error)),
    });
  return { isPending, toggle };
}
