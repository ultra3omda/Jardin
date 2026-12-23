'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { getAttendanceSheet, type SheetLine } from '@/lib/api/attendance';
import { listJournal, writeGroupJournal, type GroupWriting } from '@/lib/api/journal';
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

/** The day of a whole class: who is there, what is stored about them, what is only typed. */
export function useGroupEntry(classId: string, date: string, isOpen: boolean) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const enabled = isOpen && !!classId;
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

  // The draft carries the class and the day it was made for: it never shows on others.
  const gridId = `${classId}/${date}`;
  const [typed, setTyped] = useState({ gridId, draft: NO_DRAFT });
  const draft = typed.gridId === gridId ? typed.draft : NO_DRAFT;

  const storedOf = useMemo(
    () => new Map(journal.data?.items.map((entry) => [entry.studentId, entry])),
    [journal.data],
  );
  const children: GroupChild[] = presentFirst(sheet.data?.lines ?? []).map(
    ({ studentId, firstName, lastName, isAbsent }) => {
      const { meals, nap, mood, activitiesNote } = textsOf(storedOf.get(studentId));
      const answers = { meals, nap, mood, activitiesNote, ...draft[studentId] };
      return {
        studentId,
        name: `${firstName} ${lastName}`,
        isAbsent,
        answers,
        isFilled: storedOf.has(studentId) || Object.values(answers).some((text) => text.trim()),
      };
    },
  );

  /** The draft of one child once these answers are given: only what differs from what is stored. */
  function answered(studentId: string, answers: Answers): Draft {
    const stored = textsOf(storedOf.get(studentId));
    const changes = Object.entries({ ...draft[studentId], ...answers }).filter(
      ([field, text]) => text !== stored[field as GroupField],
    );
    return changes.length > 0 ? { [studentId]: Object.fromEntries(changes) } : {};
  }

  function change(changesOf: Record<string, Answers>) {
    const others = Object.entries(draft).filter(([studentId]) => !(studentId in changesOf));
    const changed = Object.entries(changesOf).map(([id, answers]) => answered(id, answers));
    setTyped({ gridId, draft: Object.assign({}, Object.fromEntries(others), ...changed) });
  }

  /** Gives these answers to the children who are there and have none yet. */
  function fillEmpty(answers: Answers) {
    const given = Object.entries(answers).filter(([, text]) => text.trim());
    const present = children.filter((child) => !child.isAbsent);
    change(
      Object.fromEntries(
        present.map((child) => [
          child.studentId,
          Object.fromEntries(given.filter(([field]) => !child.answers[field as GroupField])),
        ]),
      ),
    );
  }

  const saving = useMutation({
    // `_gridId` tells which class and day a failure is about.
    mutationFn: (_gridId: string) => {
      const entries = children
        .filter(({ studentId }) => studentId in draft)
        .map(({ studentId }) => ({
          studentId,
          ...Object.fromEntries(
            Object.entries(draft[studentId] ?? {}).map(([field, text]) => [
              field,
              text.trim() || null,
            ]),
          ),
        })) as GroupWriting['entries'];
      return writeGroupJournal(requireToken(token), { classId, date, entries });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['journal'] });
      setTyped({ gridId, draft: NO_DRAFT });
    },
  });

  const loading = [sheet, journal];
  return {
    children,
    isLoading: loading.some((resource) => resource.isLoading),
    loadError: loading.find((resource) => resource.isError && !resource.data)?.error ?? null,
    reload: () => loading.forEach((resource) => resource.refetch()),
    answer: (studentId: string, field: GroupField, text: string) =>
      change({ [studentId]: { [field]: text } }),
    fillEmpty,
    unsavedCount: Object.values(draft).reduce((n, answers) => n + Object.keys(answers).length, 0),
    save: () => saving.mutate(gridId),
    isSaving: saving.isPending,
    saveError: saving.isError && saving.variables === gridId ? saving.error : null,
  };
}

export type GroupEntryState = ReturnType<typeof useGroupEntry>;
