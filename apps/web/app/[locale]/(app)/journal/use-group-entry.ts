'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { getAttendanceSheet, type SheetLine } from '@/lib/api/attendance';
import {
  listJournal,
  writeGroupJournal,
  type DailyLog,
  type GroupWriting,
} from '@/lib/api/journal';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { textsOf } from '@/lib/validation/journal.schemas';

/** All the entries of a class for a day: the API gives no more at once. */
const WHOLE_CLASS = 500;

export type GroupField = 'meals' | 'nap' | 'mood' | 'activitiesNote';
export type Answers = Partial<Record<GroupField, string>>;

/** What was changed on the screen and is not saved yet, by child. */
type Draft = Record<string, Answers>;

const NO_DRAFT: Draft = {};

/** What is stored, by child. */
type Stored = ReadonlyMap<string, DailyLog>;

export interface GroupChild {
  studentId: string;
  name: string;
  isAbsent: boolean;
  /** What the screen shows for this child: stored, or typed since. */
  answers: Record<GroupField, string>;
  isFilled: boolean;
}

/** Those who are at school come first: they are the ones to write about. */
function presentFirst(lines: SheetLine[]): (SheetLine & { isAbsent: boolean })[] {
  const all = lines.map((line) => ({
    ...line,
    isAbsent: line.status === 'ABSENT' || line.status === 'EXCUSED',
  }));
  return [...all.filter((line) => !line.isAbsent), ...all.filter((line) => line.isAbsent)];
}

/** One line for each child: what is stored about them, or typed since. */
function childrenOf(lines: SheetLine[], storedOf: Stored, draft: Draft): GroupChild[] {
  return presentFirst(lines).map(({ studentId, firstName, lastName, isAbsent }) => {
    const { meals, nap, mood, activitiesNote } = textsOf(storedOf.get(studentId));
    const answers = { meals, nap, mood, activitiesNote, ...draft[studentId] };
    return {
      studentId,
      name: `${firstName} ${lastName}`,
      isAbsent,
      answers,
      isFilled: storedOf.has(studentId) || Object.values(answers).some((text) => text.trim()),
    };
  });
}

/** The draft once these answers are given: only what differs from what is stored. */
function withAnswers(draft: Draft, given: Draft, storedOf: Stored): Draft {
  const changed = Object.entries(given).map(([studentId, answers]) => {
    const stored = textsOf(storedOf.get(studentId));
    const changes = Object.entries({ ...draft[studentId], ...answers }).filter(
      ([field, text]) => text !== stored[field as GroupField],
    );
    return [studentId, Object.fromEntries(changes)];
  });
  const lines = Object.entries<Answers>({ ...draft, ...Object.fromEntries(changed) });
  return Object.fromEntries(lines.filter(([, answers]) => Object.keys(answers).length > 0));
}

/** These answers, for the children who are there and have none yet. */
function forEmptyCells(answers: Answers, children: GroupChild[]): Draft {
  const given = Object.entries(answers).filter(([, text]) => text.trim());
  const present = children.filter((child) => !child.isAbsent);
  return Object.fromEntries(
    present.map((child) => [
      child.studentId,
      Object.fromEntries(given.filter(([field]) => !child.answers[field as GroupField])),
    ]),
  );
}

/** What is sent. An answer that was emptied is removed from what is stored. */
function entriesToSave(children: GroupChild[], draft: Draft): GroupWriting['entries'] {
  return children
    .filter(({ studentId }) => studentId in draft)
    .map(({ studentId }) => ({
      studentId,
      ...Object.fromEntries(
        Object.entries(draft[studentId] ?? {}).map(([field, text]) => [field, text.trim() || null]),
      ),
    })) as GroupWriting['entries'];
}

/** Who is in the class that day, and what is stored about them. */
function useStoredDay(classId: string, date: string, enabled: boolean) {
  const sheet = useResource(
    ['attendance', 'sheet', classId, date],
    (bearer) => getAttendanceSheet(bearer, classId, date),
    { enabled },
  );
  const journal = useResource(
    ['journal', 'group', classId, date],
    (bearer) => listJournal(bearer, { classId, date, page: 1, pageSize: WHOLE_CLASS }),
    { enabled },
  );
  const storedOf: Stored = useMemo(
    () => new Map(journal.data?.items.map((entry) => [entry.studentId, entry])),
    [journal.data],
  );
  const both = [sheet, journal];
  return {
    lines: sheet.data?.lines ?? [],
    storedOf,
    isLoading: both.some((resource) => resource.isLoading),
    loadError: both.find((resource) => resource.isError && !resource.data)?.error ?? null,
    reload: () => both.forEach((resource) => resource.refetch()),
  };
}

/** The day of a whole class: who is there, what is stored about them, what is only typed. */
export function useGroupEntry(classId: string, date: string, isOpen: boolean) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { lines, storedOf, ...loading } = useStoredDay(classId, date, isOpen && !!classId);

  // The draft carries the class and the day it was made for: it never shows on others.
  const gridId = `${classId}/${date}`;
  const [typed, setTyped] = useState({ gridId, draft: NO_DRAFT });
  const draft = typed.gridId === gridId ? typed.draft : NO_DRAFT;
  const children = childrenOf(lines, storedOf, draft);
  const give = (answers: Draft) =>
    setTyped({ gridId, draft: withAnswers(draft, answers, storedOf) });

  const saving = useMutation({
    // `_gridId` tells which class and day a failure is about.
    mutationFn: (_gridId: string) => {
      const entries = entriesToSave(children, draft);
      return writeGroupJournal(requireToken(token), { classId, date, entries });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['journal'] });
      setTyped({ gridId, draft: NO_DRAFT });
    },
  });

  return {
    ...loading,
    children,
    answer: (studentId: string, field: GroupField, text: string) =>
      give({ [studentId]: { [field]: text } }),
    /** Gives these answers to the children who are there and have none yet. */
    fillEmpty: (answers: Answers) => give(forEmptyCells(answers, children)),
    unsavedCount: Object.values(draft).reduce((n, answers) => n + Object.keys(answers).length, 0),
    save: () => saving.mutate(gridId),
    isSaving: saving.isPending,
    saveError: saving.isError && saving.variables === gridId ? saving.error : null,
  };
}

export type GroupEntryState = ReturnType<typeof useGroupEntry>;
