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
import { VaccinationForm } from '@/components/crud/vaccination-form';
import {
  listVaccinations,
  createVaccination,
  updateVaccination,
  deleteVaccination,
  type Vaccination,
} from '@/lib/api/health';
import { formatDay } from '@/lib/api/school-clock';
import type { VaccinationValues } from '@/lib/validation/health.schemas';

const VACCINATIONS_KEY = ['vaccinations', 'list'] as const;

function toFormValues(v: Vaccination): Partial<VaccinationValues> {
  return {
    studentId: v.studentId,
    vaccineName: v.vaccineName,
    administeredAt: v.administeredAt,
    nextDueAt: v.nextDueAt ?? '',
    notes: v.notes ?? '',
  };
}

export function VaccinationsSection({ canManage }: { canManage: boolean }) {
  const t = useTranslations('health');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(VACCINATIONS_KEY, listVaccinations);
  const vaccinations = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Vaccination | null>(null);
  const [deleting, setDeleting] = useState<Vaccination | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: VACCINATIONS_KEY });
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: VaccinationValues) =>
      createVaccination(requireToken(accessToken), {
        ...values,
        nextDueAt: values.nextDueAt || undefined,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success('Vaccination ajoutée.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: (vars: { id: string; values: VaccinationValues }) =>
      updateVaccination(requireToken(accessToken), vars.id, {
        vaccineName: vars.values.vaccineName,
        administeredAt: vars.values.administeredAt,
        nextDueAt: vars.values.nextDueAt || null,
        notes: vars.values.notes,
      }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success('Vaccination mise à jour.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title="Vaccinations"
        description="Carnet vaccinal des élèves."
        action={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>Ajouter une vaccination</Button>
          ) : undefined
        }
        list={list}
        counted={(count) => t('vaccinationCount', { count })}
        searchLabel={canManage ? 'Rechercher un élève' : undefined}
        errorMessage="Impossible de charger les vaccinations."
        emptyTitle="Aucune vaccination"
        emptyDescription="Les vaccinations enregistrées apparaîtront ici."
        emptyAction={
          canManage
            ? { label: 'Ajouter une vaccination', onClick: () => setCreateOpen(true) }
            : undefined
        }
        skeletonCols={5}
      >
        <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
                <th className="px-4 py-3">Élève</th>
                <th className="px-4 py-3">Vaccin</th>
                <th className="px-4 py-3">Administré le</th>
                <th className="px-4 py-3">Prochain rappel</th>
                {canManage && <th className="px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {vaccinations.map((v) => (
                <tr key={v.id} className="border-b last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">{v.studentName}</td>
                  <td className="px-4 py-3">{v.vaccineName}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDay(v.administeredAt)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {v.nextDueAt ? formatDay(v.nextDueAt) : '—'}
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
              ))}
            </tbody>
          </table>
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title="Nouvelle vaccination" onClose={() => setCreateOpen(false)}>
        <VaccinationForm
          submitLabel="Créer"
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={`Modifier la vaccination de ${editing?.studentName}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <VaccinationForm
            key={editing.id}
            defaultValues={toFormValues(editing)}
            hideStudentId
            submitLabel="Enregistrer"
            pending={editMut.isPending}
            onSubmit={(values) => editMut.mutate({ id: editing.id, values })}
            onCancel={() => setEditing(null)}
          />
        )}
      </CrudModal>

      <DeleteDialog
        item={deleting}
        title={(v) => `Supprimer le vaccin ${v.vaccineName} de ${v.studentName} ?`}
        consequence={() =>
          "Il disparaîtra du carnet de vaccination, pour l'école et pour les parents."
        }
        remove={(token, v) => deleteVaccination(token, v.id)}
        done="Vaccination supprimée."
        refresh={[VACCINATIONS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
