import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, ScreenHeader, colors } from '@klasso/ui-mobile';
import { CommercialDashboard } from '@/components/dashboard/commercial-dashboard';
import { ParentDashboard } from '@/components/dashboard/parent-dashboard';
import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';
import { TeamDashboard } from '@/components/dashboard/team-dashboard';
import { useAuthStore } from '@/lib/auth/store';
import type { TenantType, UserRole } from '@/lib/auth/types';

export default function DashboardScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);

  const heading = user?.firstName
    ? t('home.heading.hello', { name: user.firstName })
    : t('home.heading.dashboard');
  const subtitle = tenant?.name ?? t('home.heading.welcome');
  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}` || 'K';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
    >
      <ScreenHeader
        title={heading}
        subtitle={subtitle}
        right={<Avatar initials={initials} size={44} />}
      />
      {user ? <DashboardOf role={user.role} school={tenant?.type ?? 'PRIMARY_SCHOOL'} /> : null}
    </ScrollView>
  );
}

function DashboardOf({ role, school }: { role: UserRole; school: TenantType }) {
  switch (role) {
    case 'PARENT':
      return <ParentDashboard school={school} />;
    case 'SUPER_ADMIN':
      return <SuperAdminDashboard />;
    case 'COMMERCIAL':
      return <CommercialDashboard />;
    default:
      return <TeamDashboard role={role} school={school} />;
  }
}
