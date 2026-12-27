import { NoConversationOpen } from './no-conversation-open';

export const dynamic = 'force-dynamic';

/** The list is drawn by the layout, which keeps it beside the conversations: see `MessagesFrame`. */
export default function MessagesPage(): JSX.Element {
  return <NoConversationOpen />;
}
