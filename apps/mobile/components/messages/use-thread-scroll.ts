import { useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import type { Message } from '@/lib/api/messaging';

/** Closer to the end than this, the person is following the conversation. */
const NEAR_END_PX = 120;

/**
 * Keeps a conversation where the person expects it: at its end when it opens
 * and while they follow it, and wherever they are reading otherwise, even when
 * older messages are added above.
 */
export function useThreadScroll(messages: Message[]) {
  const ref = useRef<ScrollView>(null);
  const position = useRef({
    offset: 0,
    contentHeight: 0,
    isFollowing: true,
    firstId: undefined as string | undefined,
  }).current;

  function keepAtEnd(): void {
    if (position.isFollowing) ref.current?.scrollToEnd({ animated: false });
  }

  return {
    ref,
    /** Goes back to the end with the next message, e.g. the one being sent. */
    follow: () => {
      position.isFollowing = true;
    },
    scrollProps: {
      scrollEventThrottle: 32,
      // The keyboard opens: the end of the thread must stay above it.
      onLayout: keepAtEnd,
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
        const distanceToEnd = contentSize.height - layoutMeasurement.height - contentOffset.y;
        position.offset = contentOffset.y;
        position.isFollowing = distanceToEnd < NEAR_END_PX;
      },
      onContentSizeChange: (_width: number, height: number) => {
        const addedHeight = height - position.contentHeight;
        const hasOlderMessages = messages.findIndex((m) => m.id === position.firstId) > 0;
        position.contentHeight = height;
        position.firstId = messages[0]?.id;
        if (hasOlderMessages) {
          ref.current?.scrollTo({ y: position.offset + addedHeight, animated: false });
        } else {
          keepAtEnd();
        }
      },
    },
  };
}
