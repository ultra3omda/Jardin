'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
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
import { VisitorLogForm } from '@/components/crud/visitor-log-form';
import {
  listVisitorLogs,
  createVisitorLog,
  updateVisitorLog,
  deleteVisitorLog,
  type VisitorLog,
} from '@/lib/api/security';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { VisitorLogValues } from '@/lib/validation/security.schemas';

const VISITORS_KEY = ['visitor-logs', 'list'] as const;

function toFormValues(v: VisitorLog, clock: SchoolClock): Partial<VisitorLogValues> {
  return {
    visitorName: v.visitorName,
    reason: v.reason ?? '',
    checkInAt: clock.toField(v.checkInAt),
    checkOutAt: v.checkOutAt ? clock.toField(v.checkOutAt) : '',
    badgeNumber: v.badgeNumber ?? '',
  };
}

export function VisitorsSection() {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { moment } = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const list = usePagedList(VISITORS_KEY, listVisitorLogs);
  const visitors = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<VisitorLog | null>(null);
  const [deleting, setDeleting] = useState<VisitorLog | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: VISITORS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: VisitorLogValues) =>
      createVisitorLog(requireToken(accessToken), {
        ...values,
        checkInAt: clock.toInstant(values.checkInAt),
        checkOutAt: values.checkOutAt ? clock.toInstant(values.checkOutAt) : undefined,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('visitSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ visitor, values }: { visitor: VisitorLog; values: VisitorLogValues }) =>
      updateVisitorLog(
        requireToken(accessToken),
        visitor.id,
        onlyChanged(
          {
            ...values,
            checkInAt: clock.toInstant(values.checkInAt, visitor.checkInAt),
            checkOutAt: values.checkOutAt
              ? clock.toInstant(values.checkOutAt, visitor.checkOutAt)
              : null,
          },
          changedFields(toFormValues(visitor, clock), values),
        ),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('visitSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('visitorsTitle')}
        description={t('visitorsIntro')}
        action={<Button onClick={() => setCreateOpen(true)}>{t('newVisitor')}</Button>}
        list={list}
        counted={(count) => t('visitCount', { count })}
        searchLabel={t('searchVisitor')}
        errorMessage={t('visitorsNotLoaded')}
        emptyTitle={t('noVisitor')}
        emptyDescription={t('noVisitorText')}
        emptyAction={{ label: t('newVisitor'), onClick: () => setCreateOpen(true) }}
        skeletonCols={5}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">{t('visitor')}</th>
                <th className="px-4 py-3">{tField('reason')}</th>
                <th className="px-4 py-3">{t('arrival')}</th>
                <th className="px-4 py-3">{t('departure')}</th>
                <th className="px-4 py-3">{t('badge')}</th>
                <th className="px-4 py-3">{tCommon('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {visitors.map((v) => (
                <tr key={v.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{v.visitorName}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{v.reason ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{moment(v.checkInAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {v.checkOutAt ? moment(v.checkOutAt) : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{v.badgeNumber ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: tCommon('edit'),
                          value: v.visitorName,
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
                          value: v.visitorName,
                        })}
                        onClick={() => setDeleting(v)}
                      >
                        {tCommon('delete')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title={t('newVisitor')} onClose={() => setCreateOpen(false)}>
        <VisitorLogForm
          submitLabel={tCommon('save')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editVisit', { name: editing.visitorName })}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <VisitorLogForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ visitor: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(v) => t('removeVisitQuestion', { name: v.visitorName })}
        consequence={(v) => t('visitLost', { moment: moment(v.checkInAt) })}
        remove={(token, v) => deleteVisitorLog(token, v.id)}
        done={t('visitRemoved')}
        refresh={[VISITORS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
