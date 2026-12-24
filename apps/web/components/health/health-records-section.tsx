'use client';

import { changedFields, onlyChanged, whose } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useToast } from '@/lib/ui/use-toast';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { Button } from '@/components/ui/button';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { SearchableList } from '@/components/crud/searchable-list';
import { HealthRecordForm } from '@/components/crud/health-record-form';
import { MEALS_KEY } from '@/lib/api/canteen-reservation';
import {
  listHealthRecords,
  createHealthRecord,
  updateHealthRecord,
  deleteHealthRecord,
  type HealthRecord,
} from '@/lib/api/health';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { HealthRecordValues } from '@/lib/validation/health.schemas';

const RECORDS_KEY = ['health-records', 'list'] as const;

/** What a card tells of a child, in the order that matters in a hurry. */
const TOLD = ['allergies', 'dietaryRestrictions', 'chronicConditions', 'medications'] as const;

function toFormValues(r: HealthRecord): Partial<HealthRecordValues> {
  return {
    studentId: r.studentId,
    bloodType: r.bloodType ?? '',
    allergies: r.allergies ?? '',
    chronicConditions: r.chronicConditions ?? '',
    medications: r.medications ?? '',
    dietaryRestrictions: r.dietaryRestrictions ?? '',
    doctorName: r.doctorName ?? '',
    doctorPhone: r.doctorPhone ?? '',
    emergencyContactName: r.emergencyContactName ?? '',
    emergencyContactPhone: r.emergencyContactPhone ?? '',
    notes: r.notes ?? '',
  };
}

export function HealthRecordsSection({ canManage }: { canManage: boolean }) {
  const t = useSchoolTexts('health');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(RECORDS_KEY, listHealthRecords);
  const records = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<HealthRecord | null>(null);
  const [deleting, setDeleting] = useState<HealthRecord | null>(null);

  // The kitchen shows the allergies written here with each meal.
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: RECORDS_KEY });
    void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
  };
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: HealthRecordValues) =>
      createHealthRecord(requireToken(accessToken), values),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('recordCreated'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ record, values }: { record: HealthRecord; values: HealthRecordValues }) =>
      updateHealthRecord(
        requireToken(accessToken),
        record.id,
        onlyChanged(values, changedFields(toFormValues(record), values)),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('recordSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('records')}
        description={t('recordsIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('newRecord')}</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('recordCount', { count })}
        searchLabel={canManage ? tField('searchStudent') : undefined}
        errorMessage={t('recordsNotLoaded')}
        emptyTitle={t('noRecord')}
        emptyDescription={t('noRecordText')}
        emptyAction={
          canManage ? { label: t('newRecord'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {records.map((r) => (
            <div key={r.id} className="space-y-2 rounded-xl border bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-navy-900">{r.studentName}</p>
                {r.bloodType && (
                  <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                    {r.bloodType}
                  </span>
                )}
              </div>
              {TOLD.filter((field) => r[field]).map((field) => (
                <p key={field} className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">
                    {tCommon('label', { label: t(`fields.${field}`) })}
                  </span>{' '}
                  {r[field]}
                </p>
              ))}
              {(r.emergencyContactName || r.emergencyContactPhone) && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">
                    {tCommon('label', { label: t('emergency') })}
                  </span>{' '}
                  {r.emergencyContactName}{' '}
                  {r.emergencyContactPhone && (
                    <a
                      href={`tel:${r.emergencyContactPhone.replace(/\s/g, '')}`}
                      dir="ltr"
                      className="whitespace-nowrap font-medium text-navy-900 underline underline-offset-4"
                    >
                      {r.emergencyContactPhone}
                    </a>
                  )}
                </p>
              )}
              {canManage && (
                <div className="flex gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={tCommon('labelled', {
                      label: tCommon('edit'),
                      value: r.studentName,
                    })}
                    onClick={() => setEditing(r)}
                  >
                    {tCommon('edit')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={tCommon('labelled', {
                      label: tCommon('delete'),
                      value: r.studentName,
                    })}
                    onClick={() => setDeleting(r)}
                  >
                    {tCommon('delete')}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title={t('newRecord')} onClose={() => setCreateOpen(false)}>
        <HealthRecordForm
          submitLabel={tCommon('create')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editRecord', whose(editing.studentName))}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <HealthRecordForm
            key={editing.id}
            defaultValues={toFormValues(editing)}
            hideStudentId
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ record: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(r) => t('removeRecordQuestion', whose(r.studentName))}
        consequence={() => t('recordLost')}
        remove={(token, r) => deleteHealthRecord(token, r.id)}
        done={t('recordRemoved')}
        refresh={[RECORDS_KEY, MEALS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
