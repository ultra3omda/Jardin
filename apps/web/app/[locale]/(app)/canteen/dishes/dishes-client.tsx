'use client';

import { useState } from 'react';

import { DeleteDialog } from '@/components/crud/delete-dialog';
import { Button } from '@/components/ui/button';
import {
  deleteDish,
  DISH_READERS,
  useDishes,
  useUpdateDish,
  type Dish,
} from '@/lib/api/canteen-reservation';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import { DishModal } from './create-dish-modal';

const TABLE_COLUMNS = ['Plat', 'Ingrédients', 'Allergènes', 'Statut', 'Actions'];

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
      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Accès non autorisé : la gestion des plats est réservée à la direction et au personnel.
      </div>
    );
  }

  function toggleActive(dish: Dish) {
    updateMutation.mutate(
      { id: dish.id, data: { active: !dish.active } },
      {
        onSuccess: () =>
          toast.success(dish.active ? 'Plat désactivé.' : 'Plat activé.'),
        onError: (error) => toast.error(errorMessage(error)),
      },
    );
  }

  return (
    <>
      <div className="flex items-center justify-end">
        <Button onClick={() => setCreateOpen(true)}>Nouveau plat</Button>
      </div>

      {isLoading ? (
        <div className="mt-6 space-y-2" role="status" aria-label="Chargement des plats">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-10 text-center dark:border-rose-900/40 dark:bg-rose-900/10">
          <p className="text-sm text-rose-700 dark:text-rose-300">
            Impossible de charger les plats.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 text-sm font-medium text-rose-700 hover:underline dark:text-rose-300"
          >
            Réessayer
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <div className="mt-6 rounded-xl border bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">Aucun plat pour l&apos;instant.</p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-4 text-sm font-medium text-primary hover:underline"
          >
            Créer le premier plat
          </button>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border bg-card">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                {TABLE_COLUMNS.map((col) => (
                  <th
                    key={col}
                    scope="col"
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground ${
                      col === 'Actions' ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col}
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
                      {dish.active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Modifier ${dish.name}`}
                        onClick={() => setEditing(dish)}
                      >
                        Modifier
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`${dish.active ? 'Désactiver' : 'Activer'} ${dish.name}`}
                        disabled={updateMutation.isPending}
                        onClick={() => toggleActive(dish)}
                      >
                        {dish.active ? 'Désactiver' : 'Activer'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Supprimer ${dish.name}`}
                        onClick={() => setDeleting(dish)}
                      >
                        Supprimer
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
        title={(dish) => `Supprimer « ${dish.name} » ?`}
        consequence={() =>
          'Ce plat ne sera plus proposé pour les menus. Les menus qui le servent déjà le gardent.'
        }
        remove={(token, dish) => deleteDish(token, dish.id)}
        done="Plat supprimé."
        refresh={DISH_READERS}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
