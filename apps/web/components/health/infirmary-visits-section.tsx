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
import { WideTable } from '@/components/ui/wide-table';
import {
  listInfirmaryVisits,
  createInfirmaryVisit,
  updateInfirmaryVisit,
  deleteInfirmaryVisit,
  type InfirmaryVisit,
  type InfirmaryOutcome,
  type SavedInfirmaryVisit,
} from '@/lib/api/health';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { InfirmaryVisitValues } from '@/lib/validation/health.schemas';

const VISITS_KEY = ['infirmary-visits', 'list'] as const;

const OUTCOME_COLOURS: Record<InfirmaryOutcome, string> = {
  RETURNED_TO_CLASS: 'bg-green-100 text-green-800',
  SENT_HOME: 'bg-orange-100 text-orange-800',
  REFERRED: 'bg-blue-100 text-blue-800',
  EMERGENCY: 'bg-red-100 text-red-800',
};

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
        emptyAction={
          canManage ? { label: t('newVisit'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={5}
      >
        <WideTable label={t('infirmary')}>
          <thead>
            <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
              <th className="px-4 py-3">{tField('student')}</th>
              <th className="px-4 py-3">{tField('date')}</th>
              <th className="px-4 py-3">{tField('reason')}</th>
              <th className="px-4 py-3">{t('outcome')}</th>
              {canManage && <th className="px-4 py-3">{tCommon('actions')}</th>}
            </tr>
          </thead>
          <tbody>
            {visits.map((v) => (
              <tr key={v.id} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{v.studentName}</td>
                <td className="px-4 py-3 text-muted-foreground">{format.moment(v.visitedAt)}</td>
                <td className="max-w-xs px-4 py-3 text-xs text-muted-foreground">
                  <WrittenText>{v.reason}</WrittenText>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${OUTCOME_COLOURS[v.outcome]}`}
                  >
                    {t(`outcomes.${v.outcome}`)}
                  </span>
                </td>
                {canManage && (
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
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
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </WideTable>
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
