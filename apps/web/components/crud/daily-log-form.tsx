'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useForm, type Control } from 'react-hook-form';

import { MEALS, MOODS, NAPS } from '@/components/journal/choices';
import { JournalPhotoField } from '@/components/journal/journal-photo-field';
import { StudentPicker } from '@/components/pickers/student-picker';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ModalActions } from '@/components/ui/modal';
import { formatDay } from '@/lib/api/classroom';
import { listJournal, type DailyLog, type JournalWriting } from '@/lib/api/journal';
import { useResource } from '@/lib/hooks/use-resource';
import {
  changesTo,
  dailyLogSchema,
  textsOf,
  type DailyLogTexts,
  type DailyLogValues,
} from '@/lib/validation/journal.schemas';

const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface DailyLogFormProps {
  /** The entry to correct. Left out, the form writes about the child and the day chosen in it. */
  entry?: DailyLog;
  /** The day proposed for a new entry. */
  day?: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (writing: JournalWriting) => void;
  onCancel: () => void;
}

/** The entry the chosen child already has that day: there is one a day, to complete. */
function useEntryOf(studentId: string, date: string, enabled: boolean): DailyLog | undefined {
  const { data } = useResource(
    ['journal', 'entry', studentId, date],
    (token) => listJournal(token, { studentId, date, page: 1, pageSize: 1 }),
    { enabled: enabled && !!studentId && !!date },
  );
  return data?.items[0];
}

export function DailyLogForm({
  entry,
  day = '',
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: DailyLogFormProps) {
  const [isSendingPhoto, setSendingPhoto] = useState(false);
  const form = useForm<DailyLogValues>({
    resolver: zodResolver(dailyLogSchema),
    defaultValues: {
      studentId: entry?.studentId ?? '',
      date: entry?.date ?? day,
      ...textsOf(entry),
    },
  });
  const { control, reset, setError, watch } = form;
  // Read so that the form keeps track of it: what is typed stays when the entry arrives.
  const { dirtyFields: _typed, errors } = form.formState;

  const existing = useEntryOf(watch('studentId'), watch('date'), !entry);
  useEffect(() => {
    if (entry) return;
    reset((values) => ({ ...values, ...textsOf(existing) }), { keepDirtyValues: true });
  }, [entry, existing, reset]);

  const stored = entry ?? existing;

  function submit({ studentId, date, ...texts }: DailyLogValues) {
    const changes = changesTo(stored, texts);
    if (!stored && Object.keys(changes).length === 0) {
      setError('root', { message: "Notez au moins une chose sur la journée de l'enfant." });
      return;
    }
    onSubmit({ entryId: stored?.id, studentId, date, changes });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        {entry ? (
          <p className="text-sm text-ink-700">
            {entry.studentName}, {formatDay(entry.date, 'full')}
          </p>
        ) : (
          <WhoAndWhen control={control} existing={existing} />
        )}
        <MoodField control={control} />
        <TextField control={control} name="meals" label="Repas" usual={MEALS} />
        <TextField control={control} name="nap" label="Sieste" usual={NAPS} />
        <TextField control={control} name="bathroom" label="Toilettes" />
        <TextField control={control} name="activitiesNote" label="Activités" isLong />
        <TextField control={control} name="generalNote" label="Note générale" isLong />
        <JournalPhotoField
          value={watch('photoUrl')}
          onChange={(address) => form.setValue('photoUrl', address, { shouldDirty: true })}
          onSending={setSendingPhoto}
        />
        {errors.root && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errors.root.message}
          </p>
        )}
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending || isSendingPhoto}>
            {pending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

type DailyLogControl = Control<DailyLogValues>;

function WhoAndWhen({ control, existing }: { control: DailyLogControl; existing?: DailyLog }) {
  return (
    <>
      <FormField
        control={control}
        name="studentId"
        render={({ field }) => (
          <FormItem required>
            <FormLabel>Élève</FormLabel>
            <FormControl>
              <StudentPicker {...field} placeholder="Rechercher un élève…" />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="date"
        render={({ field }) => (
          <FormItem required>
            <FormLabel>Date</FormLabel>
            <FormControl>
              <Input type="date" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <p role="status" className="text-sm text-ink-700 empty:hidden">
        {existing && `${existing.studentName} a déjà une entrée ce jour-là : vous la complétez.`}
      </p>
    </>
  );
}

function MoodField({ control }: { control: DailyLogControl }) {
  return (
    <FormField
      control={control}
      name="mood"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Humeur</FormLabel>
          <FormControl>
            <select className={`${FIELD_CLASS} h-10`} {...field}>
              <option value="">—</option>
              {Object.entries(MOODS).map(([mood, { emoji, label }]) => (
                <option key={mood} value={mood}>
                  {emoji} {label}
                </option>
              ))}
            </select>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function TextField({
  control,
  name,
  label,
  usual,
  isLong = false,
}: {
  control: DailyLogControl;
  name: Exclude<keyof DailyLogTexts, 'mood' | 'photoUrl'>;
  label: string;
  /** The usual answers, proposed while typing. */
  usual?: string[];
  isLong?: boolean;
}) {
  const listId = useId();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            {isLong ? (
              <textarea rows={3} className={FIELD_CLASS} {...field} />
            ) : (
              <Input list={usual && listId} autoComplete="off" {...field} />
            )}
          </FormControl>
          {usual && (
            <datalist id={listId}>
              {usual.map((answer) => (
                <option key={answer} value={answer} />
              ))}
            </datalist>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
