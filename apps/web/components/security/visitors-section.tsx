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
import { VisitorLogForm } from '@/components/crud/visitor-log-form';
import {
  listVisitorLogs,
  createVisitorLog,
  updateVisitorLog,
  deleteVisitorLog,
  type VisitorLog,
} from '@/lib/api/security';
import { useSchoolClock, type SchoolClock } from '@/lib/api/school-clock';
import type { VisitorLogValues } from '@/lib/validation/security.schemas';

const VISITORS_KEY = ['visitor-logs', 'list'] as const;

function toFormValues(v: VisitorLog, clock: SchoolClock): Partial<VisitorLogValues> {
  return {
    visitorName: v.visitorName,
    reason: v.reason ?? '',
    checkInAt: clock.toField(v.checkInAt),
    checkOutAt: v.checkOutAt ? clock.toField(v.checkOutAt) : '',
    badgeNumber: v.badgeNumber ?? '',
  };
}

export function VisitorsSection() {
  const t = useTranslations('security');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const clock = useSchoolClock();

  const list = usePagedList(VISITORS_KEY, listVisitorLogs);
  const visitors = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<VisitorLog | null>(null);
  const [deleting, setDeleting] = useState<VisitorLog | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: VISITORS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: VisitorLogValues) =>
      createVisitorLog(requireToken(accessToken), {
        ...values,
        checkInAt: clock.toInstant(values.checkInAt),
        checkOutAt: values.checkOutAt ? clock.toInstant(values.checkOutAt) : undefined,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success('Visiteur enregistré.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: ({ visitor, values }: { visitor: VisitorLog; values: VisitorLogValues }) =>
      updateVisitorLog(requireToken(accessToken), visitor.id, {
        ...values,
        checkInAt: clock.toInstant(values.checkInAt, visitor.checkInAt),
        checkOutAt: values.checkOutAt
          ? clock.toInstant(values.checkOutAt, visitor.checkOutAt)
          : null,
      }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success('Visiteur mis à jour.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title="Journal des visiteurs"
        description="Entrées et sorties des visiteurs."
        action={<Button onClick={() => setCreateOpen(true)}>Enregistrer un visiteur</Button>}
        list={list}
        counted={(count) => t('visitCount', { count })}
        searchLabel="Rechercher un visiteur"
        errorMessage="Impossible de charger le journal."
        emptyTitle="Aucun visiteur"
        emptyDescription="Les passages de visiteurs apparaîtront ici."
        emptyAction={{ label: 'Enregistrer un visiteur', onClick: () => setCreateOpen(true) }}
        skeletonCols={5}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">Visiteur</th>
                <th className="px-4 py-3">Motif</th>
                <th className="px-4 py-3">Entrée</th>
                <th className="px-4 py-3">Sortie</th>
                <th className="px-4 py-3">Badge</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visitors.map((v) => (
                <tr key={v.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{v.visitorName}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{v.reason ?? '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{clock.show(v.checkInAt)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {v.checkOutAt ? clock.show(v.checkOutAt) : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{v.badgeNumber ?? '—'}</td>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title="Nouveau visiteur" onClose={() => setCreateOpen(false)}>
        <VisitorLogForm
          submitLabel="Créer"
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal open={!!editing} title="Modifier le visiteur" onClose={() => setEditing(null)}>
        {editing && (
          <VisitorLogForm
            key={editing.id}
            defaultValues={toFormValues(editing, clock)}
            submitLabel="Enregistrer"
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ visitor: editing, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(v) => `Supprimer la visite de ${v.visitorName} ?`}
        consequence={(v) =>
          `La visite du ${clock.show(v.checkInAt)} disparaîtra du registre des visiteurs.`
        }
        remove={(token, v) => deleteVisitorLog(token, v.id)}
        done="Visite supprimée."
        refresh={[VISITORS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
