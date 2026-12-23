'use client';

import { useMutation } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import type { GradePeriod } from './grade-periods';
import { useGradebookWrite } from './gradebook-write';
import { apiBlob, apiGet, apiPost } from './http';
import { withQuery } from './query-string';

const BASE = '/api/bulletins';

/** Where the report card of a pupil stands. A family only sees those that were issued. */
export type CardStatus =
  | 'NO_GRADES'
  | 'READY'
  | 'ISSUED'
  /** Issued, but marks have changed since. */
  | 'OUTDATED';

export interface PupilCard {
  studentId: string;
  firstName: string;
  lastName: string;
  leftClass: boolean;
  status: CardStatus;
  /** By the marks of today. */
  average: number | null;
  /** On the card the family has. */
  issuedAverage: number | null;
  generatedAt: string | null;
}

export interface ClassCards {
  classId: string;
  className: string;
  schoolYear: string;
  periods: GradePeriod[];
  period: GradePeriod | null;
  canIssue: boolean;
  pupils: PupilCard[];
}

/** The report cards of a class for a term, or for the one that runs. Nothing without a class. */
export const useClassCards = (classId: string | undefined, gradePeriodId?: string) =>
  useResource<ClassCards>(
    ['bulletins', 'class', classId ?? '', gradePeriodId ?? 'current'],
    (token) => apiGet(withQuery(BASE, { classId, gradePeriodId }), token),
    { enabled: Boolean(classId) },
  );

interface CardsToIssue {
  classId: string;
  gradePeriodId: string;
  /** Issued even if they already were; without it, only the missing cards are. */
  studentIds?: string[];
}

export const useIssueCards = () =>
  useGradebookWrite((token, cards: CardsToIssue) =>
    apiPost<{ issued: number; reissued: number }>(`${BASE}/generate-class`, token, cards),
  );

export interface ChildCards {
  studentId: string;
  studentName: string;
  className: string;
  /** The issued ones, the latest term first. */
  bulletins: {
    gradePeriodId: string;
    gradePeriodName: string;
    schoolYear: string;
    generatedAt: string;
  }[];
}

/** The report cards a parent can read. */
export const useChildrenCards = () =>
  useResource<ChildCards[]>(['bulletins', 'my-children'], (token) =>
    apiGet(`${BASE}/my-children`, token),
  );

export const cardPath = (studentId: string, gradePeriodId: string): string =>
  `${BASE}/${studentId}/${gradePeriodId}/pdf`;

/** All the issued cards of a class in one file, to print them together. */
export const classCardsPath = (classId: string, gradePeriodId: string): string =>
  withQuery(`${BASE}/class-pdf`, { classId, gradePeriodId });

/** Saves a PDF of the API as a file. A new tab would be blocked: the file comes too late. */
export function useDownloadPdf() {
  const token = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: async ({ path, name }: { path: string; name: string }) =>
      saveFile(await apiBlob(path, requireToken(token)), `${name}.pdf`),
  });
}

const FORBIDDEN_IN_FILE_NAMES = /[\\/:*?"<>|]/g;
const READING_TIME_MS = 60_000;

function saveFile(content: Blob, name: string): void {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(FORBIDDEN_IN_FILE_NAMES, '-');
  link.click();
  // Safari starts reading the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), READING_TIME_MS);
}
