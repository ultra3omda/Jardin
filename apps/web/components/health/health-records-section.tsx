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
import { HealthRecordForm } from '@/components/crud/health-record-form';
import { MEALS_KEY } from '@/lib/api/canteen-reservation';
import {
  listHealthRecords,
  createHealthRecord,
  updateHealthRecord,
  deleteHealthRecord,
  type HealthRecord,
} from '@/lib/api/health';
import type { HealthRecordValues } from '@/lib/validation/health.schemas';

const RECORDS_KEY = ['health-records', 'list'] as const;

function toFormValues(r: HealthRecord): Partial<HealthRecordValues> {
  return {
    studentId: r.studentId,
    bloodType: r.bloodType ?? '',
    allergies: r.allergies ?? '',
    chronicConditions: r.chronicConditions ?? '',
    medications: r.medications ?? '',
    dietaryRestrictions: r.dietaryRestrictions ?? '',
    doctorName: r.doctorName ?? '',
    doctorPhone: r.doctorPhone ?? '',
    emergencyContactName: r.emergencyContactName ?? '',
    emergencyContactPhone: r.emergencyContactPhone ?? '',
    notes: r.notes ?? '',
  };
}

export function HealthRecordsSection({ canManage }: { canManage: boolean }) {
  const t = useTranslations('health');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();

  const list = usePagedList(RECORDS_KEY, listHealthRecords);
  const records = list.items;

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<HealthRecord | null>(null);
  const [deleting, setDeleting] = useState<HealthRecord | null>(null);

  // The kitchen shows the allergies written here with each meal.
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: RECORDS_KEY });
    void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
  };
  const errorMessage = useErrorMessage();

  const createMut = useMutation({
    mutationFn: (values: HealthRecordValues) =>
      createHealthRecord(requireToken(accessToken), values),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      toast.success('Dossier créé.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const editMut = useMutation({
    mutationFn: (vars: { id: string; values: HealthRecordValues }) => {
      const { studentId: _studentId, ...rest } = vars.values;
      void _studentId;
      return updateHealthRecord(requireToken(accessToken), vars.id, rest);
    },
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success('Dossier mis à jour.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <>
      <SearchableList
        title="Dossiers médicaux"
        description="Un dossier de santé par élève (allergies, traitements, contacts)."
        action={
          canManage ? <Button onClick={() => setCreateOpen(true)}>Nouveau dossier</Button> : undefined
        }
        list={list}
        counted={(count) => t('recordCount', { count })}
        searchLabel={canManage ? 'Rechercher un élève' : undefined}
        errorMessage="Impossible de charger les dossiers."
        emptyTitle="Aucun dossier médical"
        emptyDescription="Les dossiers de santé des élèves apparaîtront ici."
        emptyAction={
          canManage ? { label: 'Nouveau dossier', onClick: () => setCreateOpen(true) } : undefined
        }
        skeletonCols={4}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {records.map((r) => (
            <div key={r.id} className="space-y-2 rounded-xl border bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-navy-900">{r.studentName}</p>
                {r.bloodType && (
                  <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
                    {r.bloodType}
                  </span>
                )}
              </div>
              {r.allergies && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">Allergies :</span> {r.allergies}
                </p>
              )}
              {r.dietaryRestrictions && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">Régime alimentaire :</span>{' '}
                  {r.dietaryRestrictions}
                </p>
              )}
              {r.chronicConditions && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">Affections :</span>{' '}
                  {r.chronicConditions}
                </p>
              )}
              {r.medications && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">Traitements :</span> {r.medications}
                </p>
              )}
              {r.emergencyContactName && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-navy-700">Urgence :</span>{' '}
                  {r.emergencyContactName}
                  {r.emergencyContactPhone ? ` — ${r.emergencyContactPhone}` : ''}
                </p>
              )}
              {canManage && (
                <div className="flex gap-2 pt-1">
                  <Button variant="outline" size="sm" onClick={() => setEditing(r)}>
                    Modifier
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setDeleting(r)}>
                    Supprimer
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </SearchableList>

      <CrudModal open={createOpen} title="Nouveau dossier médical" onClose={() => setCreateOpen(false)}>
        <HealthRecordForm
          submitLabel="Créer"
          pending={createMut.isPending}
          onSubmit={(values) => createMut.mutate(values)}
          onCancel={() => setCreateOpen(false)}
        />
      </CrudModal>

      <CrudModal
        open={!!editing}
        title={`Modifier le dossier de ${editing?.studentName}`}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <HealthRecordForm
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
        title={(r) => `Supprimer le dossier médical de ${r.studentName} ?`}
        consequence={() =>
          "Ses allergies, ses traitements et ses contacts d'urgence ne seront plus visibles, ni pour l'infirmerie ni pour la cantine. Il faudra les saisir de nouveau pour les retrouver."
        }
        remove={(token, r) => deleteHealthRecord(token, r.id)}
        done="Dossier supprimé."
        refresh={[RECORDS_KEY, MEALS_KEY]}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
