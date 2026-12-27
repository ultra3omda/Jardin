'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { QuestionModal } from '@/components/crud/question-modal';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { WrittenText } from '@/components/ui/written-text';
import { deleteSupplier, useSuppliers, type Supplier } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';

import { SupplierModal } from './create-supplier-modal';

/** The people a school buys from, in alphabetical order. */
export function SuppliersClient() {
  const t = useTranslations('suppliers');
  const { data: suppliers = [], isLoading, isError, refetch } = useSuppliers();
  const [isCreating, setIsCreating] = useState(false);
  const [toEdit, setToEdit] = useState<Supplier | null>(null);
  const [toDelete, setToDelete] = useState<Supplier | null>(null);

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('text')}
        action={
          <Button type="button" onClick={() => setIsCreating(true)}>
            {t('new')}
          </Button>
        }
        isLoading={isLoading}
        isError={isError}
        errorMessage={t('notLoaded')}
        onRetry={refetch}
        isEmpty={suppliers.length === 0}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        skeletonCols={5}
      >
        <SupplierTable suppliers={suppliers} onEdit={setToEdit} onDelete={setToDelete} />
      </ResourceListPage>

      {isCreating && <SupplierModal onClose={() => setIsCreating(false)} />}
      {toEdit && <SupplierModal supplier={toEdit} onClose={() => setToEdit(null)} />}
      {toDelete && <DeleteSupplier supplier={toDelete} onClose={() => setToDelete(null)} />}
    </>
  );
}

interface TableProps {
  suppliers: Supplier[];
  onEdit: (supplier: Supplier) => void;
  onDelete: (supplier: Supplier) => void;
}

function SupplierTable({ suppliers, onEdit, onDelete }: TableProps) {
  const t = useTranslations('suppliers');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const { number } = useFormats();
  const about = (label: string, value: string) => tCommon('labelled', { label, value });
  return (
    <DataTable
      label={t('title')}
      columns={[
        { name: tFields('name') },
        { name: t('phone') },
        { name: t('email') },
        { name: t('taxId') },
        { name: t('expenses'), isNumber: true },
        { name: tCommon('actions'), isActions: true },
      ]}
    >
      {suppliers.map((supplier) => (
        <DataRow key={supplier.id}>
          <DataCell className="font-medium text-foreground">
            {supplier.name}
            {supplier.notes && (
              <WrittenText className="font-normal text-muted-foreground">
                {supplier.notes}
              </WrittenText>
            )}
          </DataCell>
          <DataCell className="whitespace-nowrap" dir="ltr">
            {supplier.phone}
          </DataCell>
          <DataCell>{supplier.email}</DataCell>
          <DataCell>{supplier.taxId}</DataCell>
          <DataCell isNumber>{number(supplier.expenseCount)}</DataCell>
          <DataCell>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={about(tCommon('edit'), supplier.name)}
                onClick={() => onEdit(supplier)}
              >
                {tCommon('edit')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={about(tCommon('delete'), supplier.name)}
                onClick={() => onDelete(supplier)}
              >
                {tCommon('delete')}
              </Button>
            </div>
          </DataCell>
        </DataRow>
      ))}
    </DataTable>
  );
}

function DeleteSupplier({ supplier, onClose }: { supplier: Supplier; onClose: () => void }) {
  const t = useTranslations('suppliers');
  const tCommon = useTranslations('common');
  const { id, name, expenseCount } = supplier;
  return (
    <QuestionModal
      question={tCommon('deleteNamed', { name })}
      consequence={expenseCount > 0 ? t('deleteKept', { count: expenseCount }) : t('deleteText')}
      action={t('delete')}
      act={(token) => deleteSupplier(token, id)}
      done={t('deleted')}
      notDone={t('notDeleted')}
      onClose={onClose}
    />
  );
}
