'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';

import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { StudentPicker } from '@/components/pickers/student-picker';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ModalActions } from '@/components/ui/modal';
import {
  addParticipation,
  fillParticipationsFromAttendance,
  listParticipations,
  removeParticipation,
  type Activity,
  type ActivityParticipation,
  type FilledParticipations,
} from '@/lib/api/activities';
import { useSchoolTimeZone } from '@/lib/api/classroom';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

const participantsKey = (activityId: string) => ['activity-participations', activityId] as const;

/** Changes who takes part, then reads the list again, and the count on the card. */
function useParticipantsChange<Input, Output>(
  activityId: string,
  change: (token: string, input: Input) => Promise<Output>,
  onChanged?: () => void,
) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const changing = useMutation({
    mutationFn: (input: Input) => change(requireToken(token), input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: participantsKey(activityId) }),
        queryClient.invalidateQueries({ queryKey: ['activities'] }),
      ]);
      onChanged?.();
    },
  });
  return { ...changing, send: useSendOnce(changing.mutateAsync) };
}

interface Props {
  activity: Activity;
  onClose: () => void;
}

/** Manage the students enrolled in an activity (add / remove). */
export function ManageParticipantsModal({ activity, onClose }: Props) {
  const participants = useResource(participantsKey(activity.id), (token) =>
    listParticipations(token, activity.id),
  );
  const { data } = participants;

  return (
    <CrudModal open title={`Participants : ${activity.name}`} onClose={onClose}>
      <div className="space-y-6">
        {activity.classId ? (
          <FromRollCall activity={activity} />
        ) : (
          <p className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
            Rattachez une classe à cette activité (bouton « Modifier ») pour inscrire en une fois
            les élèves présents ce jour-là.
          </p>
        )}
        {participants.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Chargement des participants…
          </p>
        ) : data ? (
          <>
            <Enrolled activityId={activity.id} participants={data} />
            <AddPupil activityId={activity.id} participants={data} />
          </>
        ) : (
          <ErrorRetry
            message="Impossible de charger les participants."
            onRetry={participants.refetch}
          />
        )}
        <ModalActions>
          <Button type="button" onClick={onClose}>
            Terminé
          </Button>
        </ModalActions>
      </div>
    </CrudModal>
  );
}

function filledText({ present, late }: FilledParticipations): string {
  const came = present + late;
  if (came === 0) return "Aucun élève n'était présent ce jour-là : personne n'est inscrit.";
  const pupils = `${came} élève${came > 1 ? 's' : ''}`;
  return `Inscription faite : ${pupils}${late > 0 ? `, dont ${late} en retard` : ''}.`;
}

/** The children who were there that day, those who came late included. */
function FromRollCall({ activity }: { activity: Activity }) {
  const dayId = useId();
  const timeZone = useSchoolTimeZone();
  const [day, setDay] = useState(() =>
    isoDateIn(timeZone, activity.scheduledAt ? new Date(activity.scheduledAt) : undefined),
  );
  const filling = useParticipantsChange(activity.id, (token, date: string) =>
    fillParticipationsFromAttendance(token, activity.id, date),
  );

  return (
    <section className="space-y-3 rounded-lg border border-ambre-200 bg-ambre-50 p-3">
      <p className="text-sm font-semibold text-navy-900">
        Activité rattachée à {activity.className ?? 'une classe'}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor={dayId}>Jour de l&apos;appel</Label>
          <Input
            id={dayId}
            type="date"
            value={day}
            onChange={(event) => {
              setDay(event.target.value);
              filling.reset();
            }}
            disabled={filling.isPending}
            className="w-auto"
          />
        </div>
        <Button
          type="button"
          onClick={() => filling.send(day)}
          disabled={!day || filling.isPending}
        >
          {filling.isPending ? 'Inscription…' : 'Inscrire les présents'}
        </Button>
      </div>
      {filling.data && (
        <p role="status" className="text-sm text-navy-900">
          {filledText(filling.data)}
        </p>
      )}
      <NotSaved what="Les présents n'ont pas été inscrits." error={filling.error} />
    </section>
  );
}

interface ParticipantsProps {
  activityId: string;
  participants: ActivityParticipation[];
}

function Enrolled({ activityId, participants }: ParticipantsProps) {
  const removal = useParticipantsChange(activityId, (token, studentId: string) =>
    removeParticipation(token, activityId, studentId),
  );
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-navy-900">
        Élèves inscrits ({participants.length})
      </h3>
      {participants.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun élève inscrit.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {participants.map(({ studentId, studentName }) => (
            <li key={studentId} className="flex items-center justify-between px-3 py-2 text-sm">
              <span className="font-medium text-navy-900">{studentName}</span>
              <button
                type="button"
                aria-label={`Retirer ${studentName}`}
                onClick={() => removal.send(studentId)}
                disabled={removal.isPending}
                className="text-xs font-medium text-destructive hover:underline disabled:opacity-50"
              >
                Retirer
              </button>
            </li>
          ))}
        </ul>
      )}
      <NotSaved what="L'élève n'est pas retiré." error={removal.error} />
    </section>
  );
}

function AddPupil({ activityId, participants }: ParticipantsProps) {
  const pickerId = useId();
  const [studentId, setStudentId] = useState('');
  const isEnrolled = participants.some((participant) => participant.studentId === studentId);
  const adding = useParticipantsChange(
    activityId,
    (token, id: string) => addParticipation(token, activityId, id),
    () => setStudentId(''),
  );

  return (
    <section className="space-y-2">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor={pickerId}>Ajouter un élève</Label>
          <StudentPicker
            id={pickerId}
            value={studentId}
            onChange={(id) => {
              setStudentId(id);
              adding.reset();
            }}
            disabled={adding.isPending}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={!studentId || isEnrolled || adding.isPending}
          onClick={() => adding.send(studentId)}
        >
          Inscrire
        </Button>
      </div>
      {isEnrolled && !adding.isPending && (
        <p role="status" className="text-xs text-muted-foreground">
          Cet élève est déjà inscrit.
        </p>
      )}
      <NotSaved what="L'élève n'est pas inscrit." error={adding.error} />
    </section>
  );
}
