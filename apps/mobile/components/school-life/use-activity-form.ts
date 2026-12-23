import { isoDateIn, localDateTimeToIso } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  ACTIVITIES_KEY,
  createActivity,
  type Activity,
  type NewActivity,
} from '@/lib/api/activities';
import { clockTimeIn, isCalendarDay, readClockTime, useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';

/** What the form shows, as text. A class left undefined is the one of the teacher. */
export interface ActivityTexts {
  name: string;
  category: string;
  day: string;
  time: string;
  duration: string;
  classId?: string;
  location: string;
  description: string;
}

export type ActivityErrors = Partial<Record<keyof ActivityTexts, string>>;

const QUARTER_MIN = 15;
const LONGEST_MIN = 24 * 60;

/** The quarter of an hour that has begun: an activity rarely starts at 10:43. */
function lastQuarter(clockTime: string): string {
  const [hours, minutes] = clockTime.split(':');
  const quarter = Math.floor(Number(minutes) / QUARTER_MIN) * QUARTER_MIN;
  return `${hours}:${String(quarter).padStart(2, '0')}`;
}

/** Minutes, `undefined` when nothing is typed, or null when it is not a number of minutes. */
function readDuration(text: string): number | null | undefined {
  if (!text.trim()) return undefined;
  const minutes = Number(text);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= LONGEST_MIN ? minutes : null;
}

function findErrors({ name, day, time, duration }: ActivityTexts): ActivityErrors {
  return {
    name: name.trim() ? undefined : i18n.t('fields.needed.name'),
    day: !day || isCalendarDay(day) ? undefined : i18n.t('fields.writeDate'),
    time: !day || readClockTime(time) ? undefined : i18n.t('fields.writeTime'),
    duration:
      readDuration(duration) === null
        ? i18n.t('activities.durationLimits', { max: LONGEST_MIN })
        : undefined,
  };
}

/** A new activity, today unless something else is typed: it is recorded as it ends. */
export function useActivityForm(ownClassId: string, onSaved: (activity: Activity) => void) {
  const timeZone = useSchoolTimeZone();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<ActivityErrors>({});
  const [texts, setTexts] = useState<ActivityTexts>(() => ({
    name: '',
    category: 'ART',
    day: isoDateIn(timeZone),
    time: lastQuarter(clockTimeIn(timeZone)),
    duration: '',
    location: '',
    description: '',
  }));
  const classId = texts.classId ?? ownClassId;

  const saving = useMutation({
    mutationFn: createActivity,
    onSuccess: async (activity) => {
      await queryClient.invalidateQueries({ queryKey: ACTIVITIES_KEY });
      onSaved(activity);
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  function toActivity(): NewActivity {
    const { day } = texts;
    const time = readClockTime(texts.time);
    return {
      name: texts.name.trim(),
      category: texts.category,
      scheduledAt: day && time ? localDateTimeToIso(`${day}T${time}`, timeZone) : undefined,
      durationMin: readDuration(texts.duration) ?? undefined,
      classId: classId || undefined,
      location: texts.location.trim() || undefined,
      description: texts.description.trim() || undefined,
    };
  }

  return {
    texts: { ...texts, classId },
    errors,
    change: (field: keyof ActivityTexts) => (text: string) =>
      setTexts((known) => ({ ...known, [field]: text })),
    save: () => {
      const found = findErrors(texts);
      setErrors(found);
      if (!Object.values(found).some(Boolean)) send(toActivity());
    },
    isSaving: saving.isPending,
    saveError: saving.error,
  };
}

export type ActivityForm = ReturnType<typeof useActivityForm>;
