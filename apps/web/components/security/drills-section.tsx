'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { requireToken } from '@/lib/auth/require-token';
import { useResource } from '@/lib/hooks/use-resource';
import { useToast } from '@/lib/ui/use-toast';
import { Button } from '@/components/ui/button';
import { CrudModal } from '@/components/crud/crud-modal';
import { DeleteDialog } from '@/components/crud/delete-dialog';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { SafetyDrillForm } from '@/components/crud/safety-drill-form';
import {
  listSafetyDrills,
  createSafetyDrill,
  updateSafetyDrill,
  deleteSafetyDrill,
  type SafetyDrill,
  type DrillType,
} from '@/lib/api/security';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import type { SafetyDrillValues } from '@/lib/validation/security.schemas';

const DRILLS_KEY = ['safety-drills', 'list'] as const;

const TYPE_LABELS: Record<DrillType, string> = {
  FIRE: 'Incendie',
  EARTHQUAKE: 'Séisme',
  LOCKDOWN: 'Confinement',
  OTHER: 'Autre',
};

function toFormValues(d: SafetyDrill, clock: SchoolClock): Partial<SafetyDrillValues> {
  return {
    type: d.type,
    conductedAt: clock.toField(d.conductedAt),
    durationMin: d.durationMin ?? undefined,
    notes: d.notes ?? '',
  };
}

export function DrillsSection() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const { data, isLoading, isError, refetch } = useResource(DRILLS_KEY, listSafetyDrills);
  const drills = data?.items ?? [];

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SafetyDrill | null>(null);
  const [deleting, setDeleting] = useState<SafetyDrill | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: DRILLS_KEY });
  const errMsg = (err: unknown, fallback: string) =>
    err instanceof Error ? err.message : fallback;

  const createMut = useMutation({
    mutationFn: (values: SafetyDrillValues) =>
      createSafetyDrill(requireToken(accessToken), {
        ...values,
        conductedAt: clock.toInstant(values.conductedAt),
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success('Exercice enregistré.');
    },
    onError: (err) => toast.error(errMsg(err, 'Création impossible.')),
  });

  const editMut = useMutation({
    mutationFn: ({ drill, values }: { drill: SafetyDrill; values: SafetyDrillValues }) =>
      updateSafetyDrill(requireToken(accessToken), drill.id, {
        ...values,
        conductedAt: clock.toInstant(values.conductedAt, drill.conductedAt),
        durationMin: values.durationMin ?? null,
      }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success('Exercice mis à jour.');
    },
    onError: (err) => toast.error(errMsg(err, 'Mise à jour impossible.')),
  });


  return (
    <>
      <ResourceListPage
        title="Exercices de sécurité"
        description="Exercices d'évacuation et de confinement."
        action={<Button onClick={() => setCreateOpen(true)}>Enregistrer un exercice</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={drills.length === 0}
        onRetry={refetch}
        errorMessage="Impossible de charger les exercices."
        emptyTitle="Aucun exercice"
        emptyDescription="Les exercices de sécurité apparaîtront ici."
        emptyAction={{ label: 'Enregistrer un exercice', onClick: () => setCreateOpen(true) }}
        skeletonCols={4}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Durée</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {drills.map((d) => (
                <tr key={d.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{TYPE_LABELS[d.type]}</td>
                  <td className="px-4 py-3 text-muted-foreground">{clock.show(d.conductedAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {d.durationMin ? `${d.durationMin} min` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{d.notes ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditing(d)}>
                        Modifier
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setDeleting(d)}>
                        Supprimer
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ResourceListPage>

      <CrudModal open={createOpen} title="Nouvel exercice" onClose={() => setCreateOpen(false)}>
        <SafetyDrillForm
          submitLabel="Créer"
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal open={!!editing} title="Modifier l&apos;exercice" onClose={() => setEditing(null)}>
        {editing && (
          <SafetyDrillForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            submitLabel="Enregistrer"
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ drill: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(d) => `Supprimer l'exercice « ${TYPE_LABELS[d.type]} » ?`}
        consequence={(d) =>
          `L'exercice du ${clock.show(d.conductedAt)} disparaîtra du registre de sécurité.`
        }
        remove={(token, d) => deleteSafetyDrill(token, d.id)}
        done="Exercice supprimé."
        refresh={[DRILLS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
