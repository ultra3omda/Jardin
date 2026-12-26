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
import { MealPlanForm } from '@/components/crud/meal-plan-form';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
import { StatusIcon } from '@/components/ui/status-icon';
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
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={
          canManage ? { label: t('addDiet'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <Table label={t('dietsTitle')}>
          <TableHead>
            <Th>{tField('student')}</Th>
            <Th>{t('diet')}</Th>
            <Th>{t('allergies')}</Th>
            <Th>{tField('status')}</Th>
            {canManage && <Th isActions>{tCommon('actions')}</Th>}
          </TableHead>
          <TableBody>
            {plans.map((p) => (
              <Tr key={p.id} className="[&>td]:py-2">
                <Td className="whitespace-nowrap font-medium">{p.studentName}</Td>
                {/* A diet is a kind of meal, not a state: its word, in ink. */}
                <Td>{t(`regimes.${p.regime}`)}</Td>
                <Td>
                  {p.allergies ? (
                    // An allergy asks for an action: a shape and its words, in that colour.
                    <span className="flex items-start gap-1.5 font-medium text-negative">
                      <StatusIcon role="negative" className="mt-0.5 h-4 w-4 shrink-0" />
                      {p.allergies}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </Td>
                <Td>
                  <StatusChip role={p.active ? 'positive' : 'neutral'}>
                    {t(p.active ? 'active' : 'inactive')}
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
                  </Td>
                )}
              </Tr>
            ))}
          </TableBody>
        </Table>
      </SearchableList>

      <CrudModal
        open={createOpen}
        title={t('addDiet')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <MealPlanForm
          submitLabel={tCommon('add')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editDiet', whose(editing.studentName))}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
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
        title={(p) => t('removeDietQuestion', whose(p.studentName))}
        consequence={() => t('dietLost')}
        remove={(token, p) => deleteMealPlan(token, p.id)}
        done={t('dietRemoved')}
        refresh={[PLANS_KEY, MEALS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
