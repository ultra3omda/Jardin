import { create } from 'zustand';

import { useAuthStore } from '@/lib/auth/store';
import type { MarkDraft } from './marks';

interface MarkDrafts {
  /** By evaluation. */
  drafts: Readonly<Record<string, MarkDraft>>;
  type: (evaluationId: string, studentId: string, text: string) => void;
  /** Lets go of what is on record now, unless something else was typed since. */
  release: (evaluationId: string, studentId: string, text: string) => void;
}

/**
 * The marks typed and not saved yet. They outlive the screen: going back by mistake, or
 * while they are being sent, loses nothing. They end with the session of who typed them.
 */
export const useMarkDrafts = create<MarkDrafts>((set) => ({
  drafts: {},
  type: (evaluationId, studentId, text) =>
    set(({ drafts }) => ({
      drafts: { ...drafts, [evaluationId]: { ...drafts[evaluationId], [studentId]: text } },
    })),
  release: (evaluationId, studentId, text) =>
    set((state) => {
      const { [studentId]: typed, ...others } = state.drafts[evaluationId] ?? {};
      return typed === text ? { drafts: { ...state.drafts, [evaluationId]: others } } : state;
    }),
}));

useAuthStore.subscribe(({ user }, { user: previous }) => {
  if (user?.id !== previous?.id) useMarkDrafts.setState({ drafts: {} });
});
