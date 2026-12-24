import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choice, colors, fonts, useTheme } from '@klasso/ui-mobile';
import { useUnreadCount } from '@/lib/api/notifications';
import { useAuthStore } from '@/lib/auth/store';
import { listOf } from '@/lib/i18n/punctuation';
import { getTabsForRole } from '@/lib/tabs';

type TabState = BottomTabBarProps['state'];
type Sections = Pick<BottomTabBarProps, 'state' | 'navigation'>;

const FIRST_SCREEN = 'dashboard';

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

/** Inactive "-outline" icon → its filled variant when the tab is active. */
function filledName(name: string): string {
  return name.endsWith('-outline') ? name.replace('-outline', '') : name;
}

/**
 * V7 premium tab bar. Renders the connected role's tabs with a soft tinted
 * "pill" behind the active item, the brand accent on the active icon/label,
 * a notifications badge, and proper home-indicator inset. Navigation logic is
 * unchanged — it just restyles the default bottom bar.
 */
export function MobileTabBar({ state, navigation }: BottomTabBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const { data: unread } = useUnreadCount();
  const tabs = getTabsForRole(role ?? 'STAFF', school);
  const activeName = state.routes[state.index]?.name;
  useFirstScreenBehind({ state, navigation });

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: 'rgba(15,20,25,0.06)',
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 4,
      }}
    >
      {tabs.map((tab) => {
        const route = state.routes.find((r) => r.name === tab.name);
        if (!route) return null;

        const isActive = activeName === tab.name;
        const count = tab.name === 'notifications' ? unread?.count ?? 0 : 0;
        const name = t(tab.label);
        const tint = isActive ? theme.primaryText : colors.ink[500];

        function onPress() {
          const event = navigation.emit({
            type: 'tabPress',
            target: route!.key,
            canPreventDefault: true,
          });
          if (isActive || event.defaultPrevented) return;
          if (tab.name === FIRST_SCREEN) navigation.reset(withNothingBehind(state, route!));
          else navigation.navigate(route!.name);
        }

        return (
          <Choice
            key={tab.name}
            role="tab"
            isChosen={isActive}
            onPress={onPress}
            accessibilityLabel={count > 0 ? listOf([name, t('notifications.unread', { count })]) : name}
            android_ripple={{ color: 'rgba(242,104,63,0.12)', borderless: true }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingTop: 2 }}
          >
            <View
              style={{
                paddingHorizontal: 16,
                paddingVertical: 4,
                borderRadius: 14,
                backgroundColor: isActive ? theme.primaryTint : 'transparent',
              }}
            >
              <Ionicons
                name={(isActive ? filledName(tab.icon) : tab.icon) as never}
                size={22}
                color={tint}
              />
              {count > 0 ? (
                <View
                  style={{
                    position: 'absolute',
                    top: -3,
                    end: 8,
                    minWidth: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: theme.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 3,
                  }}
                >
                  <Text style={{ color: theme.onPrimary, fontSize: 9, fontFamily: fonts.bodyBold }}>
                    {count > 9 ? '9+' : count}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              style={{ fontSize: 10, fontFamily: fonts.bodySemibold, color: tint }}
              numberOfLines={1}
            >
              {name}
            </Text>
          </Choice>
        );
      })}
    </View>
  );
}
