import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SectionTitle } from '@/components/ui/section-title';
import { UnreadPill } from '@/components/ui/unread-pill';
import { useUnreadCount } from '@/lib/api/notifications';
import { useAuthStore } from '@/lib/auth/store';
import { listOf } from '@/lib/i18n/punctuation';
import { ownPages, routeOf } from '@/lib/more-menu';
import { useOpenScreen } from '@/lib/open-screen';
import type { MobileTab } from '@/lib/tabs';
import { HubRow, HubRows } from './hub-row';

const BELL = 'notifications';

/** The pages of the person that their bar has no room for: their profile, their notifications. */
export function OwnPages() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const pages = role && school ? ownPages(role, school) : [];
  if (pages.length === 0) return null;
  return (
    <View style={{ marginBottom: 32 }}>
      <SectionTitle>{t('manage.account')}</SectionTitle>
      <HubRows>
        {pages.map((page) => (
          <OwnPage key={page.name} page={page} />
        ))}
      </HubRows>
    </View>
  );
}

function OwnPage({ page }: { page: MobileTab }) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const { data: unread } = useUnreadCount();
  const isBell = page.name === BELL;
  // The bar shortens the name of the bell; a row has the room to write it in full.
  const name = isBell ? t('shell.notifications') : t(page.label);
  const count = isBell ? (unread?.count ?? 0) : 0;
  return (
    <HubRow
      icon={page.icon}
      title={name}
      accessibilityLabel={count > 0 ? listOf([name, t('notifications.unread', { count })]) : name}
      trailing={count > 0 ? <UnreadPill count={count} /> : null}
      onPress={() => openScreen(routeOf(page))}
    />
  );
}
