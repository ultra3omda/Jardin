'use client';

import { isoDateIn } from '@ecole-saas/shared';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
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
import type { TextsOf } from '@/lib/i18n/texts-of';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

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
    mutationKey: participantsKey(activityId),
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
  const t = useSchoolTexts('activities');
  const tCommon = useTranslations('common');
  const participants = useResource(participantsKey(activity.id), (token) =>
    listParticipations(token, activity.id),
  );
  const { data } = participants;
  // Each press is sent at once, and only this window says why one was refused.
  const isChanging = useIsMutating({ mutationKey: participantsKey(activity.id) }) > 0;

  return (
    <CrudModal
      open
      title={tCommon('labelled', { label: t('participants'), value: activity.name })}
      onClose={onClose}
      dismissible
      isBusy={isChanging}
    >
      <div className="space-y-6">
        {activity.classId ? (
          <FromRollCall activity={activity} />
        ) : (
          <p className="rounded-md bg-sunken px-4 py-3 text-sm text-muted-foreground">
            {t('attachClass')}
          </p>
        )}
        {participants.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t('loadingParticipants')}
          </p>
        ) : data ? (
          <>
            <Enrolled activityId={activity.id} participants={data} />
            <AddPupil activityId={activity.id} participants={data} />
          </>
        ) : (
          <ErrorRetry message={t('participantsNotLoaded')} onRetry={participants.refetch} />
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isChanging}>
            {t('done')}
          </Button>
        </ModalActions>
      </div>
    </CrudModal>
  );
}

function filledText({ present, late }: FilledParticipations, t: TextsOf<'activities'>): string {
  const count = present + late;
  if (count === 0) return t('nobodyCame');
  const enrolled = t('enrolled', { count });
  return late > 0 ? `${enrolled} ${t('lateAmong', { count: late })}` : enrolled;
}

/** The children who were there that day, those who came late included. */
function FromRollCall({ activity }: { activity: Activity }) {
  const t = useSchoolTexts('activities');
  const tField = useSchoolTexts('fields');
  const dayId = useId();
  const timeZone = useSchoolTimeZone();
  const [day, setDay] = useState(() =>
    isoDateIn(timeZone, activity.scheduledAt ? new Date(activity.scheduledAt) : undefined),
  );
  const filling = useParticipantsChange(activity.id, (token, date: string) =>
    fillParticipationsFromAttendance(token, activity.id, date),
  );

  return (
    <section className="space-y-3 rounded-lg border border-hairline bg-sunken p-4">
      <p className="text-sm font-semibold text-foreground">
        {t('attachedTo', { name: activity.className ?? tField('class') })}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor={dayId}>{t('rollCallDay')}</Label>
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
          {t(filling.isPending ? 'enrolling' : 'enrol')}
        </Button>
      </div>
      {filling.data && (
        <p role="status" className="text-sm text-foreground">
          {filledText(filling.data, t)}
        </p>
      )}
      <NotSaved what={t('notEnrolled')} error={filling.error} />
    </section>
  );
}

interface ParticipantsProps {
  activityId: string;
  participants: ActivityParticipation[];
}

function Enrolled({ activityId, participants }: ParticipantsProps) {
  const t = useSchoolTexts('activities');
  const tCommon = useTranslations('common');
  const removal = useParticipantsChange(activityId, (token, studentId: string) =>
    removeParticipation(token, activityId, studentId),
  );
  return (
    <section className="space-y-2">
      <h3 className="text-base font-semibold leading-6 text-foreground">
        {t('enrolledList', { number: participants.length })}
      </h3>
      {participants.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('nobodyEnrolled')}</p>
      ) : (
        <ul className="divide-y divide-hairline rounded-lg border border-hairline">
          {participants.map(({ studentId, studentName }) => (
            <li
              key={studentId}
              className="flex min-h-11 items-center justify-between gap-3 py-1 pe-1 ps-3 text-sm"
            >
              <span className="min-w-0 break-words font-medium text-foreground">{studentName}</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={tCommon('labelled', { label: tCommon('remove'), value: studentName })}
                onClick={() => removal.send(studentId)}
                disabled={removal.isPending}
                className="shrink-0 text-negative"
              >
                {tCommon('remove')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <NotSaved what={t('stillEnrolled')} error={removal.error} />
    </section>
  );
}

function AddPupil({ activityId, participants }: ParticipantsProps) {
  const t = useSchoolTexts('activities');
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
          <Label htmlFor={pickerId}>{t('addOne')}</Label>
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
          {t('enrolOne')}
        </Button>
      </div>
      {isEnrolled && !adding.isPending && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('alreadyEnrolled')}
        </p>
      )}
      <NotSaved what={t('oneNotEnrolled')} error={adding.error} />
    </section>
  );
}
