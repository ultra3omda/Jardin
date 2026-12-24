'use client';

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
import { InfirmaryVisitForm } from '@/components/crud/infirmary-visit-form';
import {
  listInfirmaryVisits,
  createInfirmaryVisit,
  updateInfirmaryVisit,
  deleteInfirmaryVisit,
  type InfirmaryVisit,
  type InfirmaryOutcome,
} from '@/lib/api/health';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import type { InfirmaryVisitValues } from '@/lib/validation/health.schemas';

const VISITS_KEY = ['infirmary-visits', 'list'] as const;

const OUTCOME_CONFIG: Record<InfirmaryOutcome, { label: string; color: string }> = {
  RETURNED_TO_CLASS: { label: 'Retour en classe', color: 'bg-green-100 text-green-800' },
  SENT_HOME: { label: 'Renvoyé à la maison', color: 'bg-orange-100 text-orange-800' },
  REFERRED: { label: 'Orienté (médecin)', color: 'bg-blue-100 text-blue-800' },
  EMERGENCY: { label: 'Urgence', color: 'bg-red-100 text-red-800' },
};

function toFormValues(visit: InfirmaryVisit, clock: SchoolClock): Partial<InfirmaryVisitValues> {
  return {
    studentId: visit.studentId,
    visitedAt: clock.toField(visit.visitedAt),
    reason: visit.reason,
    treatment: visit.treatment ?? '',
    temperature: visit.temperature ?? undefined,
    outcome: visit.outcome,
  };
}

export function InfirmaryVisitsSection({ canManage }: { canManage: boolean }) {
  const t = useTranslations('health');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const list = usePagedList(VISITS_KEY, listInfirmaryVisits);
  const visits = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<InfirmaryVisit | null>(null);
  const [deleting, setDeleting] = useState<InfirmaryVisit | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: VISITS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: InfirmaryVisitValues) =>
      createInfirmaryVisit(requireToken(accessToken), {
        ...values,
        visitedAt: clock.toInstant(values.visitedAt),
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success('Passage enregistré.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ visit, values }: { visit: InfirmaryVisit; values: InfirmaryVisitValues }) =>
      updateInfirmaryVisit(requireToken(accessToken), visit.id, {
        visitedAt: clock.toInstant(values.visitedAt, visit.visitedAt),
        reason: values.reason,
        treatment: values.treatment,
        temperature: values.temperature ?? null,
        outcome: values.outcome,
      }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success('Passage mis à jour.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title="Infirmerie"
        description="Journal des passages et soins."
        action={
          canManage ? <Button onClick={() => setCreateOpen(true)}>Nouveau passage</Button> : undefined
        }
        list={list}
        counted={(count) => t('visitCount', { count })}
        searchLabel={canManage ? 'Rechercher un élève' : undefined}
        errorMessage="Impossible de charger les passages."
        emptyTitle="Aucun passage à l'infirmerie"
        emptyDescription="Les passages enregistrés apparaîtront ici."
        emptyAction={
          canManage ? { label: 'Nouveau passage', onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={5}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">Élève</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Motif</th>
                <th className="px-4 py-3">Issue</th>
                {canManage && <th className="px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {visits.map((v) => {
                const cfg = OUTCOME_CONFIG[v.outcome];
                return (
                  <tr key={v.id} className="border-b last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">{v.studentName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{clock.show(v.visitedAt)}</td>
                    <td className="max-w-xs px-4 py-3 text-xs text-muted-foreground">{v.reason}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cfg.color}`}
                      >
                        {cfg.label}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={() => setEditing(v)}>
                            Modifier
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setDeleting(v)}>
                            Supprimer
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title="Nouveau passage" onClose={() => setCreateOpen(false)}>
        <InfirmaryVisitForm
          submitLabel="Créer"
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={`Modifier le passage de ${editing?.studentName}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <InfirmaryVisitForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            hideStudentId
            submitLabel="Enregistrer"
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ visit: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(v) => `Supprimer le passage de ${v.studentName} ?`}
        consequence={(v) =>
          `Le passage du ${clock.show(v.visitedAt)} disparaîtra du registre de l'infirmerie, pour l'école et pour les parents.`
        }
        remove={(token, v) => deleteInfirmaryVisit(token, v.id)}
        done="Passage supprimé."
        refresh={[VISITS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
