'use client';

import { changedFields, onlyChanged, whose } from '@ecole-saas/shared';
import { Droplet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useToast } from '@/lib/ui/use-toast';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { StatusIcon } from '@/components/ui/status-icon';
import { PhoneLink } from '@/components/ui/phone-link';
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
import { cn } from '@/lib/utils';
import type { HealthRecordValues } from '@/lib/validation/health.schemas';

const RECORDS_KEY = ['health-records', 'list'] as const;

/** What a card tells of a child, in the order that matters in a hurry. */
const TOLD = ['allergies', 'dietaryRestrictions', 'chronicConditions', 'medications'] as const;
/** An allergy or a treatment asks for an action: a shape and its word, in that colour. */
const NEEDS_CARE: ReadonlySet<string> = new Set(['allergies', 'medications']);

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
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={
          canManage ? { label: t('newRecord'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {records.map((r) => (
            <Surface key={r.id} asChild>
              <article className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold leading-6 text-foreground">
                    {r.studentName}
                  </h2>
                  {r.bloodType && (
                    // A fact about the child, not a state: an icon and its letters, without colour.
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-sunken px-2 py-0.5 text-sm font-medium">
                      <Droplet className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      <span className="sr-only">
                        {tCommon('label', { label: t('fields.bloodType') })}
                      </span>{' '}
                      <bdi>{r.bloodType}</bdi>
                    </span>
                  )}
                </div>
                {TOLD.filter((field) => r[field]).map((field) => (
                  <p
                    key={field}
                    className={cn('text-sm', NEEDS_CARE.has(field) && 'relative ps-6')}
                  >
                    {NEEDS_CARE.has(field) && (
                      <StatusIcon
                        role="negative"
                        className="absolute start-0 top-0.5 h-4 w-4 text-negative"
                      />
                    )}
                    <span
                      className={cn(
                        'font-medium',
                        NEEDS_CARE.has(field) ? 'text-negative' : 'text-muted-foreground',
                      )}
                    >
                      {tCommon('label', { label: t(`fields.${field}`) })}
                    </span>{' '}
                    {r[field]}
                  </p>
                ))}
                {(r.emergencyContactName || r.emergencyContactPhone) && (
                  <p className="text-sm">
                    <span className="font-medium text-muted-foreground">
                      {tCommon('label', { label: t('emergency') })}
                    </span>{' '}
                    {r.emergencyContactName}{' '}
                    {r.emergencyContactPhone && <PhoneLink number={r.emergencyContactPhone} />}
                  </p>
                )}
                {canManage && (
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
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
              </article>
            </Surface>
          ))}
        </div>
      </SearchableList>

      <CrudModal
        open={createOpen}
        title={t('newRecord')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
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
        isBusy={editMut.isPending}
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
