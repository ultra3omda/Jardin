'use client';

import { Tags } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { FilterSelect } from '@/components/crud/filter-select';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { updateFeeType, useFeeTypes, useFeeWrite, type FeeType } from '@/lib/api/fees';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

import { FeePage } from '../_components/fee-page';
import { FeeBadge, FeeCell, FeeTable } from '../_components/fee-table';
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
    { name: tField('category') },
    { name: t('amount') },
    { name: tField('level') },
    { name: tField('schoolYear') },
    { name: tField('students'), isNumber: true },
    { name: tField('status') },
    { name: tCommon('actions'), isUntitled: true },
  ];
  return (
    <FeeTable label={t('title')} columns={columns}>
      {fees.map((fee) => (
        <FeeRow key={fee.id} fee={fee} {...actions} />
      ))}
    </FeeTable>
  );
}

function FeeRow({ fee, onEdit, onRemove }: { fee: FeeType } & RowActions) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { money, number } = useFormats();
  const { isPending, toggle } = useOffered(fee);
  const actions = [
    { label: tCommon('edit'), act: () => onEdit(fee) },
    { label: t(fee.active ? 'disable' : 'enable'), act: toggle, disabled: isPending },
    { label: tCommon('delete'), act: () => onRemove(fee) },
  ];
  return (
    <tr className="hover:bg-muted/30">
      <FeeCell className="font-medium">{fee.name}</FeeCell>
      <FeeCell>{t(`categories.${fee.category}`)}</FeeCell>
      <FeeCell className="whitespace-nowrap tabular-nums">
        {t(`amountPer.${fee.recurrence}`, { amount: money(fee.defaultAmount) })}
      </FeeCell>
      <FeeCell>{fee.level ?? t('everyLevel')}</FeeCell>
      <FeeCell className="whitespace-nowrap">{fee.schoolYear}</FeeCell>
      <FeeCell isNumber>{number(fee.assignedCount)}</FeeCell>
      <FeeCell>
        <FeeBadge tone={fee.active ? 'good' : 'over'}>
          {t(fee.active ? 'active' : 'inactive')}
        </FeeBadge>
      </FeeCell>
      <FeeCell>
        <div className="flex justify-end gap-2">
          {actions.map(({ label, act, disabled }) => (
            <Button
              key={label}
              variant="outline"
              size="sm"
              aria-label={tCommon('labelled', { label, value: fee.name })}
              disabled={disabled}
              onClick={act}
            >
              {label}
            </Button>
          ))}
        </div>
      </FeeCell>
    </tr>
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
