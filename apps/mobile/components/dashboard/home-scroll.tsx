import { isoDateIn } from '@ecole-saas/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, ScreenHeader, semantic } from '@klasso/ui-mobile';
import { formatLongDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { useAuthStore } from '@/lib/auth/store';
import { isReadByHome } from '@/lib/dashboard/home-reads';
import { asTitle, listOf } from '@/lib/i18n/punctuation';
import { useRefreshControl } from '@/lib/use-refresh-control';

const PAGE_MARGIN = 16;

interface HomeScrollProps {
  /** What stays at the top while the rest scrolls: the choice of a child. */
  pinned?: ReactNode;
  /** In place of the initials: the way out of a shared device. */
  actions?: ReactNode;
  children: ReactNode;
}

type Read = () => Promise<unknown>;

/** Where a part of the first screen says what it reads again with it. */
const HomeReads = createContext<((read: Read) => () => void) | null>(null);

/**
 * For a part of the first screen that reads what only it can name (the registers of the classes
 * of a teacher): `read` is called when the screen is pulled down.
 */
export function useHomeRead(read: Read): void {
  const add = useContext(HomeReads);
  useEffect(() => add?.(read), [add, read]);
}

/**
 * The first screen of everybody: « Bonjour, Prénom », the day and the school, then what concerns
 * the person. Pulled down, it reads again what it shows, and nothing of the other screens.
 */
export function HomeScroll({ pinned, actions, children }: HomeScrollProps) {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const reads = useRef(new Set<Read>()).current;
  const add = useMemo(
    () => (read: Read) => {
      reads.add(read);
      return () => void reads.delete(read);
    },
    [reads],
  );
  const refreshControl = useRefreshControl(() =>
    Promise.all([
      queryClient.invalidateQueries({ predicate: isReadByHome }),
      ...[...reads].map((read) => read()),
    ]),
  );
  return (
    <HomeReads.Provider value={add}>
      <HomeScrollView
        pinned={pinned}
        actions={actions}
        refreshControl={refreshControl}
        top={insets.top}
      >
        {children}
      </HomeScrollView>
    </HomeReads.Provider>
  );
}

interface HomeScrollViewProps extends HomeScrollProps {
  refreshControl: ReturnType<typeof useRefreshControl>;
  /** The edge of the phone that the screen keeps clear of. */
  top: number;
}

function HomeScrollView({ pinned, actions, children, refreshControl, top }: HomeScrollViewProps) {
  return (
    <ScrollView
      refreshControl={refreshControl}
      stickyHeaderIndices={pinned ? [1] : undefined}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ paddingTop: top + PAGE_MARGIN, paddingBottom: 32 }}
    >
      <View style={{ paddingHorizontal: PAGE_MARGIN }}>
        <HomeHeader actions={actions} />
      </View>
      {pinned ? (
        <View
          style={{
            backgroundColor: semantic.page,
            paddingHorizontal: PAGE_MARGIN,
            paddingBottom: 16,
          }}
        >
          {pinned}
        </View>
      ) : null}
      <View style={{ paddingHorizontal: PAGE_MARGIN }}>{children}</View>
    </ScrollView>
  );
}

function HomeHeader({ actions }: { actions?: ReactNode }) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const timeZone = useSchoolTimeZone();

  const heading = user?.firstName
    ? t('home.heading.hello', { name: user.firstName })
    : t('home.heading.dashboard');
  const today = asTitle(formatLongDay(isoDateIn(timeZone)));
  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'K';

  return (
    <ScreenHeader
      title={heading}
      // The people of Klasso itself have no school: they are welcomed, as before.
      help={tenant?.name ? listOf([today, tenant.name]) : t('home.heading.welcome')}
      actions={actions ?? <Avatar initials={initials} size={44} />}
    />
  );
}
