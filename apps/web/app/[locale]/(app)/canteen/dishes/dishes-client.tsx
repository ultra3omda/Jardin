'use client';

import { UtensilsCrossed } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DeleteDialog } from '@/components/crud/delete-dialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import {
  deleteDish,
  DISH_READERS,
  useDishes,
  useUpdateDish,
  type Dish,
} from '@/lib/api/canteen-reservation';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { DishModal } from './create-dish-modal';

function TagList({ values, tone }: { values: string[]; tone: 'neutral' | 'warning' }) {
  if (values.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
  const cls =
    tone === 'warning'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200'
      : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200';
  return (
    <div className="flex flex-wrap gap-1">
      {values.map((v) => (
        <span key={v} className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>
          {v}
        </span>
      ))}
    </div>
  );
}

export function DishesClient() {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const user = useAuthStore((s) => s.user);

  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  const { data, isLoading, isError, refetch } = useDishes();
  const updateMutation = useUpdateDish();

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Dish | null>(null);
  const [deleting, setDeleting] = useState<Dish | null>(null);

  if (!canManage) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('dishesTitle')} />
        <ReservedTo people="staff" />
      </div>
    );
  }

  function toggleActive(dish: Dish) {
    updateMutation.mutate(
      { id: dish.id, data: { active: !dish.active } },
      {
        onSuccess: () => toast.success(t(dish.active ? 'dishDisabled' : 'dishEnabled')),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  }

  const columns = [
    t('dish'),
    t('ingredients'),
    t('courses.allergens'),
    tField('status'),
    tCommon('actions'),
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dishesTitle')}
        description={t('dishesIntro')}
        actions={<Button onClick={() => setCreateOpen(true)}>{t('newDish')}</Button>}
      />

      {isLoading ? (
        <div className="space-y-2" role="status" aria-label={t('loadingDishes')}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <ErrorRetry message={t('dishesNotLoaded')} onRetry={refetch} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-8 w-8" />}
          title={t('noDish')}
          action={{ label: t('firstDish'), onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground last:text-end"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.map((dish) => (
                <tr key={dish.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 text-sm font-medium">{dish.name}</td>
                  <td className="px-4 py-3">
                    <TagList values={dish.ingredients} tone="neutral" />
                  </td>
                  <td className="px-4 py-3">
                    <TagList values={dish.allergens} tone="warning" />
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        dish.active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200'
                          : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300'
                      }`}
                    >
                      {t(dish.active ? 'active' : 'inactive')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: tCommon('edit'),
                          value: dish.name,
                        })}
                        onClick={() => setEditing(dish)}
                      >
                        {tCommon('edit')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: t(dish.active ? 'disable' : 'enable'),
                          value: dish.name,
                        })}
                        disabled={updateMutation.isPending}
                        onClick={() => toggleActive(dish)}
                      >
                        {t(dish.active ? 'disable' : 'enable')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={tCommon('labelled', {
                          label: tCommon('delete'),
                          value: dish.name,
                        })}
                        onClick={() => setDeleting(dish)}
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
      )}

      <DishModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <DishModal open={editing !== null} dish={editing} onClose={() => setEditing(null)} />
      <DeleteDialog
        item={deleting}
        title={(dish) => tCommon('deleteNamed', { name: dish.name })}
        consequence={() => t('dishLost')}
        remove={(token, dish) => deleteDish(token, dish.id)}
        done={t('dishRemoved')}
        refresh={DISH_READERS}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
