import { useNavigation } from '@react-navigation/native';
import { useMutation } from '@tanstack/react-query';

import { openConversation, type Conversation } from '@/lib/api/messaging';

/**
 * Opens the conversation with somebody, created when there was none, then leads to it. Who went
 * back or to another tab before the answer stays there: nothing is taken from under their eyes.
 * `opening` is the account whose conversation is on its way, null when there is none.
 */
export function useOpenConversation() {
  const navigation = useNavigation();
  const { mutate, isPending, error, variables } = useMutation({ mutationFn: openConversation });

  // Given to `mutate`, it is not called once the screen is gone.
  const open = (recipientUserId: string, lead: (conversation: Conversation) => void) =>
    mutate(recipientUserId, {
      onSuccess: (conversation) => {
        if (navigation.isFocused()) lead(conversation);
      },
    });
  return { open, opening: isPending ? variables : null, error };
}
