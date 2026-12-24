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
import { MealPlanForm } from '@/components/crud/meal-plan-form';
import {
  listMealPlans,
  createMealPlan,
  updateMealPlan,
  deleteMealPlan,
  type MealPlan,
} from '@/lib/api/canteen';
import { MEALS_KEY } from '@/lib/api/canteen-reservation';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { MealPlanValues } from '@/lib/validation/canteen.schemas';

const PLANS_KEY = ['meal-plans', 'list'] as const;

function toFormValues(plan: MealPlan): Partial<MealPlanValues> {
  return {
    studentId: plan.studentId,
    regime: plan.regime,
    allergies: plan.allergies ?? '',
    active: plan.active,
    notes: plan.notes ?? '',
  };
}

export function MealPlansSection({ canManage }: { canManage: boolean }) {
  const t = useSchoolTexts('canteen');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(PLANS_KEY, listMealPlans);
  const plans = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<MealPlan | null>(null);
  const [deleting, setDeleting] = useState<MealPlan | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: PLANS_KEY });
    void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
  };
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: MealPlanValues) => createMealPlan(requireToken(accessToken), values),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('dietAdded'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ plan, values }: { plan: MealPlan; values: MealPlanValues }) =>
      updateMealPlan(
        requireToken(accessToken),
        plan.id,
        onlyChanged(values, changedFields(toFormValues(plan), values)),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('dietSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('dietsTitle')}
        description={t('dietsIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('addDiet')}</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('dietCount', { count })}
        searchLabel={canManage ? tField('searchStudent') : undefined}
        errorMessage={t('dietsNotLoaded')}
        emptyTitle={t('noDiet')}
        emptyDescription={t('noDietText')}
        emptyAction={
          canManage ? { label: t('addDiet'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">{tField('student')}</th>
                <th className="px-4 py-3">{t('diet')}</th>
                <th className="px-4 py-3">{t('allergies')}</th>
                <th className="px-4 py-3">{tField('status')}</th>
                {canManage && <th className="px-4 py-3">{tCommon('actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{p.studentName}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                      {t(`regimes.${p.regime}`)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{p.allergies ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        p.active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {t(p.active ? 'active' : 'inactive')}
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
                            value: p.studentName,
                          })}
                          onClick={() => setEditing(p)}
                        >
                          {tCommon('edit')}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={tCommon('labelled', {
                            label: tCommon('delete'),
                            value: p.studentName,
                          })}
                          onClick={() => setDeleting(p)}
                        >
                          {tCommon('delete')}
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title={t('addDiet')} onClose={() => setCreateOpen(false)}>
        <MealPlanForm
          submitLabel={tCommon('add')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editDiet', { name: editing.studentName })}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <MealPlanForm
            key={editing.id}
            defaultValues={toFormValues(editing)}
            hideStudentId
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ plan: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(p) => t('removeDietQuestion', { name: p.studentName })}
        consequence={() => t('dietLost')}
        remove={(token, p) => deleteMealPlan(token, p.id)}
        done={t('dietRemoved')}
        refresh={[PLANS_KEY, MEALS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
