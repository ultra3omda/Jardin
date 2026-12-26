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
import { WrittenText } from '@/components/ui/written-text';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { SearchableList } from '@/components/crud/searchable-list';
import { InfirmaryVisitForm } from '@/components/crud/infirmary-visit-form';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import {
  listInfirmaryVisits,
  createInfirmaryVisit,
  updateInfirmaryVisit,
  deleteInfirmaryVisit,
  type InfirmaryVisit,
  type SavedInfirmaryVisit,
} from '@/lib/api/health';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { InfirmaryVisitValues } from '@/lib/validation/health.schemas';

const VISITS_KEY = ['infirmary-visits', 'list'] as const;

function toFormValues(visit: InfirmaryVisit, clock: SchoolClock): Partial<InfirmaryVisitValues> {
  return {
    studentId: visit.studentId,
    visitedAt: clock.toField(visit.visitedAt),
    reason: visit.reason,
    treatment: visit.treatment ?? '',
    temperature: visit.temperature ?? undefined,
    outcome: visit.outcome,
  };
}

export function InfirmaryVisitsSection({ canManage }: { canManage: boolean }) {
  const t = useSchoolTexts('health');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const format = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const list = usePagedList(VISITS_KEY, listInfirmaryVisits);
  const visits = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<InfirmaryVisit | null>(null);
  const [deleting, setDeleting] = useState<InfirmaryVisit | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: VISITS_KEY });
  const errorMessage = useErrorMessage();

  /** The family of a pupil sent home has to know, by telephone if Klasso reaches none of them. */
  const sayItIsSaved = ({ studentName, reachedParents }: SavedInfirmaryVisit) => {
    toast.success(
      reachedParents ? t('visitSavedAndTold', { count: reachedParents }) : t('visitSaved'),
    );
    if (reachedParents === 0) toast.error(t('nobodyTold', whose(studentName)), 'family');
  };

  const createMut = useMutation({
    mutationFn: (values: InfirmaryVisitValues) =>
      createInfirmaryVisit(requireToken(accessToken), {
        ...values,
        visitedAt: clock.toInstant(values.visitedAt),
      }),
    onSuccess: (saved) => {
      invalidate();
      setCreateOpen(false);
      sayItIsSaved(saved);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ visit, values }: { visit: InfirmaryVisit; values: InfirmaryVisitValues }) =>
      updateInfirmaryVisit(
        requireToken(accessToken),
        visit.id,
        onlyChanged(
          {
            ...values,
            visitedAt: clock.toInstant(values.visitedAt, visit.visitedAt),
            temperature: values.temperature ?? null,
          },
          changedFields(toFormValues(visit, clock), values),
        ),
      ),
    onSuccess: (saved) => {
      invalidate();
      setEditing(null);
      sayItIsSaved(saved);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('infirmary')}
        description={t('visitsIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('newVisit')}</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('visitCount', { count })}
        searchLabel={canManage ? tField('searchStudent') : undefined}
        errorMessage={t('visitsNotLoaded')}
        emptyTitle={t('noVisit')}
        emptyDescription={t('noVisitText')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={
          canManage ? { label: t('newVisit'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={5}
      >
        <Table label={t('infirmary')}>
          <TableHead>
            <Th>{tField('student')}</Th>
            <Th>{tField('date')}</Th>
            <Th>{tField('reason')}</Th>
            <Th>{t('outcome')}</Th>
            {canManage && <Th isActions>{tCommon('actions')}</Th>}
          </TableHead>
          <TableBody>
            {visits.map((v) => (
              <Tr key={v.id}>
                <Td className="whitespace-nowrap font-medium">{v.studentName}</Td>
                <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
                  {format.moment(v.visitedAt)}
                </Td>
                <Td className="max-w-xs text-muted-foreground">
                  <WrittenText>{v.reason}</WrittenText>
                </Td>
                <Td>
                  <StatusChip domain="infirmary" value={v.outcome}>
                    {t(`outcomes.${v.outcome}`)}
                  </StatusChip>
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
        title={t('newVisit')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <InfirmaryVisitForm
          submitLabel={tCommon('save')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editVisit', whose(editing.studentName))}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
      >
        {editing && (
          <InfirmaryVisitForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            hideStudentId
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ visit: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(v) => t('removeVisitQuestion', whose(v.studentName))}
        consequence={(v) => t('visitLost', { moment: format.moment(v.visitedAt) })}
        remove={(token, v) => deleteInfirmaryVisit(token, v.id)}
        done={t('visitRemoved')}
        refresh={[VISITS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
