'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useForm, type Control } from 'react-hook-form';

import {
  storedOf,
  useUsualAnswers,
  wordsOf,
  type UsualAnswers,
} from '@/components/journal/choices';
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
import { listJournal, type DailyLog, type JournalWriting } from '@/lib/api/journal';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import {
  changesTo,
  dailyLogSchema,
  textsOf,
  type DailyLogTexts,
  type DailyLogValues,
} from '@/lib/validation/journal.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface DailyLogFormProps {
  /** The entry to correct. Left out, the form writes about the child and the day chosen in it. */
  entry?: DailyLog;
  /** The day proposed for a new entry. */
  day?: string;
  /** Today at the school: a new entry is about a day that has come. */
  latest?: string;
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
  latest,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: DailyLogFormProps) {
  const t = useTranslations('journal');
  const tCommon = useTranslations('common');
  const { longDay } = useFormats();
  const usual = useUsualAnswers();
  const [isSendingPhoto, setSendingPhoto] = useState(false);
  const form = useForm<DailyLogValues>({
    resolver: useSchemaResolver(dailyLogSchema),
    defaultValues: {
      studentId: entry?.studentId ?? '',
      date: entry?.date ?? day,
      ...inWords(textsOf(entry), usual),
    },
  });
  const { control, reset, setError, watch } = form;
  // Read so that the form keeps track of it: what is typed stays when the entry arrives.
  const { dirtyFields: _typed, errors } = form.formState;

  const existing = useEntryOf(watch('studentId'), watch('date'), !entry);
  useEffect(() => {
    if (entry) return;
    const said = inWords(textsOf(existing), usual);
    reset((values) => ({ ...values, ...said }), { keepDirtyValues: true });
  }, [entry, existing, reset, usual]);

  const stored = entry ?? existing;

  function submit({ studentId, date, ...texts }: DailyLogValues) {
    const changes = changesTo(stored, {
      ...texts,
      meals: storedOf(usual.meals, texts.meals),
      nap: storedOf(usual.nap, texts.nap),
    });
    if (!stored && Object.keys(changes).length === 0) {
      setError('root', { message: t('somethingNeeded') });
      return;
    }
    onSubmit({ entryId: stored?.id, studentId, date, changes });
  }

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(submit)} className="space-y-4">
        {entry ? (
          <p className="text-sm text-ink-700">
            {t('entryOf', { name: entry.studentName, day: longDay(entry.date) })}
          </p>
        ) : (
          <WhoAndWhen control={control} existing={existing} latest={latest} />
        )}
        <MoodField control={control} usual={usual.mood} />
        <TextField control={control} name="meals" label={t('fields.meals')} usual={usual.meals} />
        <TextField control={control} name="nap" label={t('fields.nap')} usual={usual.nap} />
        <TextField control={control} name="bathroom" label={t('fields.bathroom')} />
        <TextField control={control} name="activitiesNote" label={t('fields.activities')} isLong />
        <TextField control={control} name="generalNote" label={t('fields.note')} isLong />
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
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={pending || isSendingPhoto}>
            {tCommon(pending ? 'saving' : 'save')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

/** The usual answers, stored in French, in the words of the reader. */
function inWords(
  texts: DailyLogTexts,
  usual: Record<'meals' | 'nap', UsualAnswers>,
): DailyLogTexts {
  return {
    ...texts,
    meals: wordsOf(usual.meals, texts.meals),
    nap: wordsOf(usual.nap, texts.nap),
  };
}

type DailyLogControl = Control<DailyLogValues>;

function WhoAndWhen({
  control,
  existing,
  latest,
}: {
  control: DailyLogControl;
  existing?: DailyLog;
  latest?: string;
}) {
  const t = useTranslations('journal');
  const tField = useSchoolTexts('fields');
  return (
    <>
      <FormField
        control={control}
        name="studentId"
        render={({ field }) => (
          <FormItem required>
            <FormLabel>{tField('student')}</FormLabel>
            <FormControl>
              <StudentPicker {...field} />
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
            <FormLabel>{tField('date')}</FormLabel>
            <FormControl>
              <Input type="date" max={latest} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <p role="status" className="text-sm text-ink-700">
        {existing && t('completing', { name: existing.studentName })}
      </p>
    </>
  );
}

function MoodField({ control, usual }: { control: DailyLogControl; usual: UsualAnswers }) {
  const t = useTranslations('journal');
  return (
    <FormField
      control={control}
      name="mood"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('fields.mood')}</FormLabel>
          <FormControl>
            <select className={`${FIELD_CLASS} h-10`} {...field}>
              <option value="">—</option>
              {[...usual].map(([mood, words]) => (
                <option key={mood} value={mood}>
                  {words}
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
  usual?: UsualAnswers;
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
              {[...usual.values()].map((words) => (
                <option key={words} value={words} />
              ))}
            </datalist>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
