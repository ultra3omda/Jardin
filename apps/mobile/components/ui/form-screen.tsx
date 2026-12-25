import { HeaderHeightContext } from '@react-navigation/elements';
import { useContext, type Context, type ReactNode } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

import { AboveKeyboard, colors } from '@klasso/ui-mobile';

/** Typed by its package with the React types of the site (18), which ours (19) do not accept. */
const TitleBarHeight = HeaderHeightContext as unknown as Context<number | undefined>;

/** A page, under its title bar if it has one, that stays above the keyboard. */
export function PageAboveKeyboard({ children }: { children: ReactNode }) {
  const titleBar = useContext(TitleBarHeight) ?? 0;
  return (
    <AboveKeyboard offset={titleBar} style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      {children}
    </AboveKeyboard>
  );
}

/** A page with fields to fill in. It scrolls, and none of them stays under the keyboard. */
export function FormScreen({ children, ...scroll }: ScrollViewProps) {
  return (
    <PageAboveKeyboard>
      <ScrollView keyboardShouldPersistTaps="handled" {...scroll}>
        {children}
      </ScrollView>
    </PageAboveKeyboard>
  );
}
