import type { ReactNode } from 'react';

import { MessagesFrame } from './messages-frame';

/** `/messages` and `/messages/[id]`: the list stays beside the conversation that is read. */
export default function MessagesLayout({ children }: { children: ReactNode }): JSX.Element {
  return <MessagesFrame>{children}</MessagesFrame>;
}
