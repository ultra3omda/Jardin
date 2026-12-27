import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { semantic, useTheme } from '@klasso/ui-mobile';

/** Side of a station, and the room the thread takes before what is written. */
const STATION = 12;
export const THREAD_ROOM = 24;
const LINE_WIDTH = 2;
/** A station stands beside the first line of its text, which is 20 high. */
const BESIDE_FIRST_LINE = 4;

const LINE: ViewStyle = {
  position: 'absolute',
  start: (STATION - LINE_WIDTH) / 2,
  top: BESIDE_FIRST_LINE + STATION / 2,
  bottom: BESIDE_FIRST_LINE + STATION / 2,
  width: LINE_WIDTH,
  backgroundColor: semantic.hairline,
};

/**
 * A way in the order it is travelled: round stations on a line, drawn as the thread of the day
 * (pages/vie-scolaire.md). It reads from the top whatever the language; the line stands at the
 * start of the texts.
 */
export function Thread({ children }: { children: ReactNode }) {
  return (
    <View style={{ paddingStart: THREAD_ROOM, gap: 8 }}>
      <View style={LINE} />
      {children}
    </View>
  );
}

/** One place on the way, with what is said of it. */
export function Station({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View>
      <View
        style={{
          position: 'absolute',
          start: -THREAD_ROOM,
          top: BESIDE_FIRST_LINE,
          width: STATION,
          height: STATION,
          borderRadius: STATION / 2,
          borderWidth: LINE_WIDTH,
          borderColor: theme.primary,
          backgroundColor: semantic.card,
        }}
      />
      {children}
    </View>
  );
}
