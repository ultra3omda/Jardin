import { create } from 'zustand';

import { useAuthStore } from '@/lib/auth/use-auth-store';

type Drafts = Record<string, string>;

/** What somebody has started to write in each conversation. In memory only: it is private. */
const useDrafts = create<Drafts>(() => ({}));

// What one person was writing is never shown to the next one in the same tab.
useAuthStore.subscribe(({ user }, { user: previous }) => {
  if (previous && previous.id !== user?.id) useDrafts.setState({}, true);
});

export interface Draft {
  text: string;
  write: (text: string) => void;
  /** Once sent. What was typed while the message was leaving is kept. */
  forget: (sent: string) => void;
}

/** What is being written in a conversation, which waits there while the person is elsewhere. */
export function useDraft(conversationId: string): Draft {
  const text = useDrafts((drafts) => drafts[conversationId] ?? '');
  const write = (typed: string) => useDrafts.setState({ [conversationId]: typed });
  return {
    text,
    write,
    forget: (sent) => {
      if (useDrafts.getState()[conversationId]?.trim() === sent) write('');
    },
  };
}
