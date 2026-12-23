import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { fetchAttendanceSheet, type SheetLine } from './attendance';
import {
  JOURNAL_KEY,
  changesTo,
  fetchJournal,
  textsOf,
  writeGroupJournal,
  type JournalTexts,
} from './journal';

/** All the entries of a class for a day: the API gives no more at once. */
const WHOLE_CLASS = 500;

export type GroupField = 'meals' | 'nap' | 'mood' | 'activitiesNote';
export type Answers = Partial<Record<GroupField, string>>;

/** What was changed on the screen and is not saved yet, by child. */
type Draft = Record<string, Answers>;

export interface GroupChild {
  studentId: string;
  name: string;
  isAbsent: boolean;
  /** What the screen shows for this child: stored, or given since. */
  answers: Pick<JournalTexts, GroupField>;
  hasEntry: boolean;
}

/** Those who are at school come first: they are the ones to write about. */
function presentFirst(lines: SheetLine[]): (SheetLine & { isAbsent: boolean })[] {
  const all = lines.map((line) => ({
    ...line,
    isAbsent: line.status === 'ABSENT' || line.status === 'EXCUSED',
  }));
  return [...all.filter((line) => !line.isAbsent), ...all.filter((line) => line.isAbsent)];
}

/** The day of a whole class: who is there, what is stored about them, what is only on the screen. */
export function useGroupJournal(classId: string, date: string, onSaved: () => void) {
  const queryClient = useQueryClient();
  const sheet = useQuery({
    queryKey: ['attendance', 'sheet', classId, date],
    queryFn: () => fetchAttendanceSheet(classId, date),
    staleTime: 0,
  });
  const journal = useQuery({
    queryKey: [...JOURNAL_KEY, 'group', classId, date],
    queryFn: () => fetchJournal({ classId, date }, 1, WHOLE_CLASS),
    staleTime: 0,
  });
  const [draft, setDraft] = useState<Draft>({});

  const storedOf = new Map(journal.data?.items.map((entry) => [entry.studentId, entry]));
  const children: GroupChild[] = presentFirst(sheet.data?.lines ?? []).map(
    ({ studentId, firstName, lastName, isAbsent }) => {
      const { meals, nap, mood, activitiesNote } = textsOf(storedOf.get(studentId));
      const answers = { meals, nap, mood, activitiesNote, ...draft[studentId] };
      return {
        studentId,
        name: `${firstName} ${lastName}`,
        isAbsent,
        answers,
        hasEntry: storedOf.has(studentId) || Object.values(answers).some((text) => text.trim()),
      };
    },
  );

  const changes = Object.entries(draft)
    .map(([studentId, answers]) => ({ studentId, ...changesTo(storedOf.get(studentId), answers) }))
    .filter((entry) => Object.keys(entry).length > 1);

  const saving = useMutation({
    mutationFn: () => writeGroupJournal({ classId, date, entries: changes }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: JOURNAL_KEY });
      onSaved();
    },
  });

  function answer(studentId: string, field: GroupField, text: string) {
    setDraft((known) => ({ ...known, [studentId]: { ...known[studentId], [field]: text } }));
  }

  /** Gives these answers to the children who are there and have none yet. */
  function fillEmpty(given: Answers) {
    const present = children.filter((child) => !child.isAbsent);
    const filled = present.map(({ studentId, answers }) => {
      const empty = Object.entries(given).filter(([field]) => !answers[field as GroupField]);
      return [studentId, { ...draft[studentId], ...Object.fromEntries(empty) }] as const;
    });
    setDraft({ ...draft, ...Object.fromEntries(filled) });
  }

  const loading = [sheet, journal];
  return {
    children,
    isLoading: loading.some((query) => query.isLoading),
    hasFailed: loading.some((query) => query.isError && !query.data),
    reload: () => loading.forEach((query) => void query.refetch()),
    answer,
    fillEmpty,
    /** One per answer, not counting the key of the child. */
    unsavedCount: changes.reduce((count, entry) => count + Object.keys(entry).length - 1, 0),
    save: () => saving.mutate(),
    isSaving: saving.isPending,
    saveError: saving.error,
  };
}

export type GroupJournalState = ReturnType<typeof useGroupJournal>;
