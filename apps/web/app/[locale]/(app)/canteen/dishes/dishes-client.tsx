'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  UnderName,
  WIDE_ONLY,
} from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
import { StatusChip } from '@/components/ui/status-chip';
import {
  deleteDish,
  DISH_READERS,
  useDishes,
  useUpdateDish,
  type Dish,
} from '@/lib/api/canteen-reservation';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { DishModal } from './create-dish-modal';

export function DishesClient() {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');

  const { data, isLoading, isError, refetch } = useDishes();
  const dishes = data ?? [];
  const toggle = useDishToggle();

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Dish | null>(null);
  const [deleting, setDeleting] = useState<Dish | null>(null);

  return (
    <>
      <ResourceListPage
        title={t('dishesTitle')}
        description={t('dishesIntro')}
        action={<Button onClick={() => setCreateOpen(true)}>{t('newDish')}</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={dishes.length === 0}
        onRetry={refetch}
        errorMessage={t('dishesNotLoaded')}
        emptyIllustration="cantine-service"
        emptyTitle={t('noDish')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={{ label: t('firstDish'), onClick: () => setCreateOpen(true) }}
        skeletonCols={5}
      >
        <Table label={t('dishesTitle')}>
          <TableHead>
            <Th>{t('dish')}</Th>
            <Th className={WIDE_ONLY}>{t('ingredients')}</Th>
            <Th>{t('courses.allergens')}</Th>
            <Th className={WIDE_ONLY}>{tField('status')}</Th>
            <Th isActions>{tCommon('actions')}</Th>
          </TableHead>
          <TableBody>
            {dishes.map((dish) => (
              <DishRow
                key={dish.id}
                dish={dish}
                toggle={toggle}
                onEdit={setEditing}
                onDelete={setDeleting}
              />
            ))}
          </TableBody>
        </Table>
      </ResourceListPage>

      {createOpen && <DishModal onClose={() => setCreateOpen(false)} />}
      {editing && <DishModal dish={editing} onClose={() => setEditing(null)} />}
      <DeleteDialog
        item={deleting}
        title={(dish) => tCommon('deleteNamed', { name: dish.name })}
        consequence={() => t('dishLost')}
        remove={(token, dish) => deleteDish(token, dish.id)}
        done={t('dishRemoved')}
        refresh={DISH_READERS}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

/** Takes a dish off the menus to come, or puts it back. One at a time. */
function useDishToggle() {
  const t = useTranslations('canteen');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const update = useUpdateDish();
  return {
    isBusy: update.isPending,
    run: (dish: Dish) =>
      update.mutate(
        { id: dish.id, data: { active: !dish.active } },
        {
          onSuccess: () => toast.success(t(dish.active ? 'dishDisabled' : 'dishEnabled')),
          onError: (error) => toast.error(errorMessage(error)),
        },
      ),
  };
}

interface DishRowProps {
  dish: Dish;
  toggle: ReturnType<typeof useDishToggle>;
  onEdit: (dish: Dish) => void;
  onDelete: (dish: Dish) => void;
}

function DishRow({ dish, toggle, onEdit, onDelete }: DishRowProps) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const status = (
    <StatusChip role={dish.active ? 'positive' : 'neutral'}>
      {t(dish.active ? 'active' : 'inactive')}
    </StatusChip>
  );

  return (
    <Tr className="[&>td]:py-2">
      <Td className="font-medium">
        {dish.name}
        <UnderName>{list(dish.ingredients)}</UnderName>
        {/* On a phone, only what is out of the ordinary: a dish that is no longer served. */}
        {!dish.active && <UnderName>{status}</UnderName>}
      </Td>
      <Td className={cn(WIDE_ONLY, 'text-muted-foreground')}>{list(dish.ingredients) || '—'}</Td>
      {/* In full, in ink: what a dish contains is read before it is served. */}
      <Td className={dish.allergens.length > 0 ? 'font-medium' : 'text-muted-foreground'}>
        {list(dish.allergens) || '—'}
      </Td>
      <Td className={WIDE_ONLY}>{status}</Td>
      <Td className="text-end">
        <EditMenu
          name={dish.name}
          onEdit={() => onEdit(dish)}
          others={[
            {
              label: t(dish.active ? 'disable' : 'enable'),
              icon: dish.active ? EyeOff : Eye,
              onSelect: () => toggle.run(dish),
              isDisabled: toggle.isBusy,
            },
          ]}
          onDelete={() => onDelete(dish)}
        />
      </Td>
    </Tr>
  );
}
