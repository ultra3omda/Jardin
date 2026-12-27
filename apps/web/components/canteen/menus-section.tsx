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
import { Surface } from '@/components/ui/card';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { SearchableList } from '@/components/crud/searchable-list';
import { CanteenMenuForm } from '@/components/crud/canteen-menu-form';
import { MenuContents } from '@/components/canteen/menu-contents';
import {
  listCanteenMenus,
  createCanteenMenu,
  updateCanteenMenu,
  deleteCanteenMenu,
  MENUS_KEY,
  type CanteenMenu,
} from '@/lib/api/canteen';
import { MEALS_KEY } from '@/lib/api/canteen-reservation';
import { useFormats } from '@/lib/i18n/use-formats';
import type { CanteenMenuValues } from '@/lib/validation/canteen.schemas';

const LIST_KEY = [...MENUS_KEY, 'list'] as const;

function toFormValues(menu: CanteenMenu): Partial<CanteenMenuValues> {
  return {
    date: menu.date,
    starter: menu.starter ?? '',
    main: menu.main ?? '',
    dessert: menu.dessert ?? '',
    vegetarian: menu.vegetarian ?? '',
    dishIds: menu.dishes.map((dish) => dish.id),
  };
}

export function MenusSection({ canManage }: { canManage: boolean }) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const { longDay } = useFormats();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(LIST_KEY, listCanteenMenus);
  const menus = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CanteenMenu | null>(null);
  const [deleting, setDeleting] = useState<CanteenMenu | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: MENUS_KEY });
    void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
  };
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: CanteenMenuValues) => createCanteenMenu(requireToken(accessToken), values),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success(t('menuAdded'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ menu, values }: { menu: CanteenMenu; values: CanteenMenuValues }) =>
      updateCanteenMenu(
        requireToken(accessToken),
        menu.id,
        onlyChanged(values, changedFields(toFormValues(menu), values)),
      ),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success(t('menuSaved'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title={t('menusTitle')}
        description={t('menusIntro')}
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>{t('addMenu')}</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('menuCount', { count })}
        errorMessage={t('menusNotLoaded')}
        emptyIllustration="menu-a-venir"
        emptyTitle={t('noMenu')}
        emptyDescription={t('menusToCome')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={
          canManage ? { label: t('addMenu'), onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {menus.map((m) => (
            <Surface key={m.id} asChild>
              <article className="flex flex-col gap-3">
                <h2 className="border-b border-hairline pb-3 text-base font-semibold leading-6 text-foreground">
                  {longDay(m.date)}
                </h2>
                <MenuContents menu={m} className="space-y-3" />
                {canManage && (
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('edit'),
                        value: longDay(m.date),
                      })}
                      onClick={() => setEditing(m)}
                    >
                      {tCommon('edit')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={tCommon('labelled', {
                        label: tCommon('delete'),
                        value: longDay(m.date),
                      })}
                      onClick={() => setDeleting(m)}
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
        title={t('addMenu')}
        onClose={() => setCreateOpen(false)}
        isBusy={createMut.isPending}
      >
        <CanteenMenuForm
          submitLabel={tCommon('add')}
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={editing && t('editMenu', { day: longDay(editing.date) })}
        onClose={() => setEditing(null)}
        isBusy={editMut.isPending}
      >
        {editing && (
          <CanteenMenuForm
            key={editing.id}
            defaultValues={toFormValues(editing)}
            servedDishes={editing.dishes}
            hideDate
            submitLabel={tCommon('save')}
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ menu: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(m) => t('removeMenuQuestion', { day: longDay(m.date) })}
        consequence={() => t('menuLost')}
        remove={(token, m) => deleteCanteenMenu(token, m.id)}
        done={t('menuRemoved')}
        refresh={[MENUS_KEY, MEALS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
