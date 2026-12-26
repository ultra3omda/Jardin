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
import { VaccinationForm } from '@/components/crud/vaccination-form';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import {
  listVaccinations,
  createVaccination,
  updateVaccination,
  deleteVaccination,
  type Vaccination,
} from '@/lib/api/health';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { VaccinationValues } from '@/lib/validation/health.schemas';

const VACCINATIONS_KEY = ['vaccinations', 'list'] as const;

function toFormValues(v: Vaccination): Partial<VaccinationValues> {
  return {
    studentId: v.studentId,
    vaccineName: v.vaccineName,
    administeredAt: v.administeredAt,
    nextDueAt: v.nextDueAt ?? '',
    notes: v.notes ?? '',
  };
}

export function VaccinationsSection({ canManage }: { canManage: boolean }) {
  const t = useSchoolTexts('health');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { day } = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(VACCINATIONS_KEY, listVaccinations);
  const vaccinations = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Vaccination | null>(null);
  const [deleting, setDeleting] = useState<Vaccination | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: VACCINATIONS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: VaccinationValues) =>
      createVaccination(requireToken(accessToken), {
        ...values,
        nextDueAt: values.nextDueAt || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('vaccinationAdded'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ entry, values }: { entry: Vaccination; values: VaccinationValues }) =>
      updateVaccination(
        requireToken(accessToken),
        entry.id,
        onlyChanged(
          { ...values, nextDueAt: values.nextDueAt || null },
          changedFields(toFormValues(entry), values),
        ),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('vaccinationSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('vaccinations')}
        description={t('vaccinationsIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('addVaccination')}</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('vaccinationCount', { count })}
        searchLabel={canManage ? tField('searchStudent') : undefined}
        errorMessage={t('vaccinationsNotLoaded')}
        emptyTitle={t('noVaccination')}
        emptyDescription={t('noVaccinationText')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={
          canManage ? { label: t('addVaccination'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={5}
      >
        <Table label={t('vaccinations')}>
          <TableHead>
            <Th>{tField('student')}</Th>
            <Th>{t('vaccine')}</Th>
            <Th>{t('dateGiven')}</Th>
            <Th>{t('nextBooster')}</Th>
            {canManage && <Th isActions>{tCommon('actions')}</Th>}
          </TableHead>
          <TableBody>
            {vaccinations.map((v) => (
              <Tr key={v.id}>
                <Td className="whitespace-nowrap font-medium">{v.studentName}</Td>
                <Td>{v.vaccineName}</Td>
                <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
                  {day(v.administeredAt)}
                </Td>
                <Td className="tabular-nums text-muted-foreground">
                  {/* A booster with a date is planned: the date is its word. */}
                  {v.nextDueAt ? <StatusChip role="info">{day(v.nextDueAt)}</StatusChip> : '—'}
                </Td>
                {canManage && (
                  <Td>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: tCommon('edit'),
                          value: v.studentName,
                        })}
                        onClick={() => setEditing(v)}
                      >
                        {tCommon('edit')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: tCommon('delete'),
                          value: v.studentName,
                        })}
                        onClick={() => setDeleting(v)}
                      >
                        {tCommon('delete')}
                      </Button>
                    </div>
                  </Td>
                )}
              </Tr>
            ))}
          </TableBody>
        </Table>
      </SearchableList>

      <CrudModal
        open={createOpen}
        title={t('addVaccination')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <VaccinationForm
          submitLabel={tCommon('add')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editVaccination', whose(editing.studentName))}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
      >
        {editing && (
          <VaccinationForm
            key={editing.id}
            defaultValues={toFormValues(editing)}
            hideStudentId
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ entry: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(v) =>
          t('removeVaccinationQuestion', { vaccine: v.vaccineName, ...whose(v.studentName) })
        }
        consequence={() => t('vaccinationLost')}
        remove={(token, v) => deleteVaccination(token, v.id)}
        done={t('vaccinationRemoved')}
        refresh={[VACCINATIONS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
