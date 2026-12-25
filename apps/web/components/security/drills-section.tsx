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
import { SafetyDrillForm } from '@/components/crud/safety-drill-form';
import { WideTable } from '@/components/ui/wide-table';
import {
  listSafetyDrills,
  createSafetyDrill,
  updateSafetyDrill,
  deleteSafetyDrill,
  type SafetyDrill,
} from '@/lib/api/security';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { SafetyDrillValues } from '@/lib/validation/security.schemas';

const DRILLS_KEY = ['safety-drills', 'list'] as const;

function toFormValues(d: SafetyDrill, clock: SchoolClock): Partial<SafetyDrillValues> {
  return {
    type: d.type,
    conductedAt: clock.toField(d.conductedAt),
    durationMin: d.durationMin ?? undefined,
    notes: d.notes ?? '',
  };
}

export function DrillsSection() {
  const t = useTranslations('security');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { moment, list: listed } = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const list = usePagedList(DRILLS_KEY, listSafetyDrills);
  const drills = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SafetyDrill | null>(null);
  const [deleting, setDeleting] = useState<SafetyDrill | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: DRILLS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: SafetyDrillValues) =>
      createSafetyDrill(requireToken(accessToken), {
        ...values,
        conductedAt: clock.toInstant(values.conductedAt),
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('drillSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ drill, values }: { drill: SafetyDrill; values: SafetyDrillValues }) =>
      updateSafetyDrill(
        requireToken(accessToken),
        drill.id,
        onlyChanged(
          {
            ...values,
            conductedAt: clock.toInstant(values.conductedAt, drill.conductedAt),
            durationMin: values.durationMin ?? null,
          },
          changedFields(toFormValues(drill, clock), values),
        ),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('drillSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const about = ({ type, conductedAt }: SafetyDrill) =>
    listed([t(`drillTypes.${type}`), moment(conductedAt)]);

  return (
    <>
      <SearchableList
        title={t('drillsTitle')}
        description={t('drillsIntro')}
        action={<Button onClick={() => setCreateOpen(true)}>{t('newDrill')}</Button>}
        list={list}
        counted={(count) => t('drillCount', { count })}
        errorMessage={t('drillsNotLoaded')}
        emptyTitle={t('noDrill')}
        emptyDescription={t('noDrillText')}
        emptyAction={{ label: t('newDrill'), onClick: () => setCreateOpen(true) }}
        skeletonCols={4}
      >
        <WideTable label={t('drillsTitle')}>
          <thead>
            <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
              <th className="px-4 py-3">{tField('type')}</th>
              <th className="px-4 py-3">{tField('date')}</th>
              <th className="px-4 py-3">{t('length')}</th>
              <th className="px-4 py-3">{tField('notes')}</th>
              <th className="px-4 py-3">{tCommon('actions')}</th>
            </tr>
          </thead>
          <tbody>
            {drills.map((d) => (
              <tr key={d.id} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium">{t(`drillTypes.${d.type}`)}</td>
                <td className="px-4 py-3 text-muted-foreground">{moment(d.conductedAt)}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {d.durationMin ? t('minutes', { minutes: d.durationMin }) : '—'}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{d.notes ?? '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('edit'),
                        value: about(d),
                      })}
                      onClick={() => setEditing(d)}
                    >
                      {tCommon('edit')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('delete'),
                        value: about(d),
                      })}
                      onClick={() => setDeleting(d)}
                    >
                      {tCommon('delete')}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </WideTable>
      </SearchableList>

      <CrudModal
        open={createOpen}
        title={t('newDrill')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <SafetyDrillForm
          submitLabel={tCommon('save')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={t('editDrill')}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
      >
        {editing && (
          <SafetyDrillForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ drill: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(d) => t('removeDrillQuestion', { type: t(`drillTypes.${d.type}`) })}
        consequence={(d) => t('drillLost', { moment: moment(d.conductedAt) })}
        remove={(token, d) => deleteSafetyDrill(token, d.id)}
        done={t('drillRemoved')}
        refresh={[DRILLS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
