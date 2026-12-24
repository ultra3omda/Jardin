'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { Button } from '@/components/ui/button';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { SearchableList } from '@/components/crud/searchable-list';
import { TransportAssignmentForm } from '@/components/crud/transport-assignment-form';
import {
  listTransportAssignments,
  createTransportAssignment,
  deleteTransportAssignment,
  listBusRoutes,
  type TransportAssignment,
  type TransportDirection,
} from '@/lib/api/transport';
import type { TransportAssignmentValues } from '@/lib/validation/transport.schemas';

const ASSIGNMENTS_KEY = ['transport-assignments', 'list'] as const;
const ROUTES_KEY = ['bus-routes', 'list'] as const;

const DIRECTION_LABELS: Record<TransportDirection, string> = {
  MORNING: 'Matin',
  EVENING: 'Soir',
  BOTH: 'Aller-retour',
};

export function AssignmentsSection({ canManage }: { canManage: boolean }) {
  const t = useTranslations('transport');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(ASSIGNMENTS_KEY, listTransportAssignments);
  // Routes are needed for the assignment form's route/stop pickers (managers only).
  const { data: routesData } = useResource(ROUTES_KEY, listBusRoutes, { enabled: canManage });
  const assignments = list.items;
  const routes = routesData?.items ?? [];

  const [createOpen, setCreateOpen] = useState(false);
  const [deleting, setDeleting] = useState<TransportAssignment | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY });
    // The lines show how many pupils they carry.
    void queryClient.invalidateQueries({ queryKey: ROUTES_KEY });
  };
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: TransportAssignmentValues) =>
      createTransportAssignment(requireToken(accessToken), {
        studentId: values.studentId,
        routeId: values.routeId,
        stopId: values.stopId || undefined,
        direction: values.direction,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success('Affectation créée.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title="Affectations"
        description="Élèves affectés aux lignes de transport."
        action={canManage ? <Button onClick={() => setCreateOpen(true)}>Affecter un élève</Button> : undefined}
        list={list}
        counted={(count) => t('assignmentCount', { count })}
        searchLabel={canManage ? 'Rechercher un élève' : undefined}
        errorMessage="Impossible de charger les affectations."
        emptyTitle="Aucune affectation"
        emptyDescription="Les affectations de transport apparaîtront ici."
        emptyAction={canManage ? { label: 'Affecter un élève', onClick: () => setCreateOpen(true) } : undefined}
        skeletonCols={4}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">Élève</th>
                <th className="px-4 py-3">Ligne</th>
                <th className="px-4 py-3">Arrêt</th>
                <th className="px-4 py-3">Direction</th>
                {canManage && <th className="px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{a.studentName}</td>
                  <td className="px-4 py-3">{a.routeName}</td>
                  <td className="px-4 py-3 text-muted-foreground">{a.stopName ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                      {DIRECTION_LABELS[a.direction]}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <Button variant="outline" size="sm" onClick={() => setDeleting(a)}>
                        Supprimer
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title="Nouvelle affectation" onClose={() => setCreateOpen(false)}>
        <TransportAssignmentForm
          routes={routes}
          submitLabel="Créer"
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(a) => `Supprimer l'affectation de ${a.studentName} ?`}
        consequence={(a) =>
          `L'élève n'aura plus de place sur « ${a.routeName} » (${DIRECTION_LABELS[a.direction].toLowerCase()}).`
        }
        remove={(token, a) => deleteTransportAssignment(token, a.id)}
        done="Affectation supprimée."
        refresh={[ASSIGNMENTS_KEY, ROUTES_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
