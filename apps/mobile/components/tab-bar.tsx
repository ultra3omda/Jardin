import { TOUCH_TARGET_PX } from '@ecole-saas/shared';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice, ICON_SIZE, Icon, Text, haptic, semantic, useTheme } from '@klasso/ui-mobile';
import { UnreadPill } from '@/components/ui/unread-pill';
import { useUnreadCount } from '@/lib/api/notifications';
import { useAuthStore } from '@/lib/auth/store';
import { useBottomBar } from '@/lib/bottom-bar';
import { listOf } from '@/lib/i18n/punctuation';
import { MORE, reachedFromMore } from '@/lib/more-menu';
import { getTabsForRole, type MobileTab } from '@/lib/tabs';

type TabState = BottomTabBarProps['state'];
type Sections = Pick<BottomTabBarProps, 'state' | 'navigation'>;

const FIRST_SCREEN = 'dashboard';
const BELL = 'notifications';
/** A label grows with the text of the phone, as far as five of them still fit side by side. */
const LARGEST_LABEL = 1.3;
const BAR_PADDING = 4;

/** From the first screen, the button of the phone leaves the app instead of going back. */
function withNothingBehind(state: TabState, first: TabState['routes'][number]): TabState {
  return {
    ...state,
    index: state.routes.indexOf(first),
    history: [{ type: 'route', key: first.key }],
  };
}

/**
 * A page opened directly, as after signing in again, gets the first screen behind it: the button
 * of the phone leads there. A browser keeps the pages that were displayed by itself.
 */
function useFirstScreenBehind({ state, navigation }: Sections): void {
  const first = state.routes.find(({ name }) => name === FIRST_SCREEN);
  const isAlone = state.history.length === 1 && state.history[0]?.key !== first?.key;

  useEffect(() => {
    if (Platform.OS === 'web' || !first || !isAlone) return;
    navigation.reset({ ...state, history: [{ type: 'route', key: first.key }, ...state.history] });
  }, [first, isAlone, navigation, state]);
}

/** Tells the toasts how high the bar stands above the edge of the phone, while it is there. */
function useBarHeight(edge: number): (event: LayoutChangeEvent) => void {
  const setHeight = useBottomBar((bar) => bar.setHeight);
  useEffect(() => () => setHeight(0), [setHeight]);
  return ({ nativeEvent }) => setHeight(Math.max(0, nativeEvent.layout.height - edge));
}

/** The counter stands on the corner of the icon, towards the end of the line. */
const ON_THE_ICON: ViewStyle = { position: 'absolute', top: -4, start: 12 };

const TAB: ViewStyle = {
  flex: 1,
  minWidth: 0,
  minHeight: TOUCH_TARGET_PX.mobile,
  alignItems: 'center',
  justifyContent: 'center',
  gap: 2,
  paddingVertical: 4,
};

/** The tabs of the connected person, the one the displayed page belongs to, and where the bell rings. */
function useMenu(shown: string | undefined) {
  const role = useAuthStore((s) => s.user?.role) ?? 'STAFF';
  const school = useAuthStore((s) => s.tenant?.type);
  const tabs = getTabsForRole(role);
  const underMore = reachedFromMore(role, school);
  /** Its own tab, or « Plus » for what was opened from there. */
  function tabOf(section: string | undefined): string | undefined {
    if (tabs.some(({ name }) => name === section)) return section;
    return section && underMore.includes(section) ? MORE : undefined;
  }
  return { tabs, chosen: tabOf(shown), bell: tabOf(BELL) };
}

/**
 * The bar of the tabs: those of the connected role, five at most. The chosen one takes the colour
 * of the school on its icon and its label, with nothing painted behind; the bell counts what is
 * not read. Navigation is the one of the default bar.
 */
export function MobileTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { data: unread } = useUnreadCount();
  const shown = state.routes[state.index]?.name;
  const { tabs, chosen, bell } = useMenu(shown);
  const noteHeight = useBarHeight(insets.bottom);
  useFirstScreenBehind({ state, navigation });

  return (
    <View
      accessibilityRole="tablist"
      onLayout={noteHeight}
      style={{
        flexDirection: 'row',
        backgroundColor: semantic.card,
        borderTopWidth: 1,
        borderTopColor: semantic.hairline,
        paddingTop: BAR_PADDING,
        paddingBottom: Math.max(insets.bottom, BAR_PADDING),
        paddingHorizontal: BAR_PADDING,
      }}
    >
      {tabs.map((tab) => (
        <TabButton
          key={tab.name}
          tab={tab}
          state={state}
          navigation={navigation}
          isChosen={chosen === tab.name}
          count={tab.name === bell ? (unread?.count ?? 0) : 0}
        />
      ))}
    </View>
  );
}

interface TabButtonProps extends Sections {
  tab: MobileTab;
  /** The page displayed belongs to it. */
  isChosen: boolean;
  /** What waits to be read behind it. */
  count: number;
}

function TabButton({ tab, state, navigation, isChosen, count }: TabButtonProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const route = state.routes.find(({ name }) => name === tab.name);
  if (!route) return null;
  const isShown = state.routes[state.index]?.key === route.key;
  const name = t(tab.label);

  function onPress() {
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (isShown || event.defaultPrevented) return;
    haptic('selection');
    if (tab.name === FIRST_SCREEN) navigation.reset(withNothingBehind(state, route));
    else navigation.navigate(route.name);
  }

  return (
    <Choice
      role="tab"
      isChosen={isChosen}
      onPress={onPress}
      accessibilityLabel={count > 0 ? listOf([name, t('notifications.unread', { count })]) : name}
      android_ripple={{ color: theme.primaryTint, borderless: true }}
      style={TAB}
    >
      <TabFace tab={tab} name={name} count={count} isChosen={isChosen} />
    </Choice>
  );
}

interface TabFaceProps {
  tab: MobileTab;
  name: string;
  count: number;
  isChosen: boolean;
}

function TabFace({ tab, name, count, isChosen }: TabFaceProps) {
  const tone = isChosen ? 'action' : 'muted';
  return (
    <>
      <View>
        <Icon name={tab.icon} size={ICON_SIZE.button} tone={tone} />
        {count > 0 ? <UnreadPill count={count} style={ON_THE_ICON} /> : null}
      </View>
      <Text
        variant="chip"
        tone={tone}
        numberOfLines={1}
        maxFontSizeMultiplier={LARGEST_LABEL}
        style={{ maxWidth: '100%' }}
      >
        {name}
      </Text>
    </>
  );
}
