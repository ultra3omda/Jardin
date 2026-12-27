'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { QuestionModal } from '@/components/crud/question-modal';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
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
  return (
    <DataTable
      label={t('title')}
      columns={[
        { name: tFields('name') },
        { name: t('phone'), className: WIDE_ONLY },
        { name: t('email'), className: WIDE_ONLY },
        { name: t('taxId'), className: WIDE_ONLY },
        { name: t('expenses'), isNumber: true, className: WIDE_ONLY },
        { name: tCommon('actions'), isActions: true },
      ]}
    >
      {suppliers.map((supplier) => (
        <SupplierRow key={supplier.id} supplier={supplier} onEdit={onEdit} onDelete={onDelete} />
      ))}
    </DataTable>
  );
}

type RowProps = Omit<TableProps, 'suppliers'> & { supplier: Supplier };

function SupplierRow({ supplier, onEdit, onDelete }: RowProps) {
  const t = useTranslations('suppliers');
  const tCommon = useTranslations('common');
  const { list, number } = useFormats();
  const named = (label: string, value: string) => tCommon('labelled', { label, value });
  const phone = supplier.phone && (
    <bdi dir="ltr" className="whitespace-nowrap">
      {supplier.phone}
    </bdi>
  );
  return (
    <DataRow>
      <DataCell className="font-medium text-foreground">
        {supplier.name}
        {supplier.notes && (
          <WrittenText className="font-normal text-muted-foreground">{supplier.notes}</WrittenText>
        )}
        <UnderName>
          {phone && <p>{phone}</p>}
          {list([
            supplier.email || null,
            supplier.taxId && named(t('taxId'), supplier.taxId),
            named(t('expenses'), number(supplier.expenseCount)),
          ])}
        </UnderName>
      </DataCell>
      <DataCell className={WIDE_ONLY}>{phone}</DataCell>
      <DataCell className={WIDE_ONLY}>{supplier.email}</DataCell>
      <DataCell className={WIDE_ONLY}>{supplier.taxId}</DataCell>
      <DataCell isNumber className={WIDE_ONLY}>
        {number(supplier.expenseCount)}
      </DataCell>
      <DataCell className="py-0.5 text-end">
        <EditMenu
          name={supplier.name}
          onEdit={() => onEdit(supplier)}
          onDelete={() => onDelete(supplier)}
        />
      </DataCell>
    </DataRow>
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
