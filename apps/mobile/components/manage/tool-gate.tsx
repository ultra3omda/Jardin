import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, colors } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { toolsFor, whyClosed } from '@/lib/manage-tools';

/** The list of the tools, which is not one of them. */
const HUB = 'index';

/** Opens a screen of the hub to those it is made for. The others came by a link: they are told. */
export function ToolGate({ screen, children }: { screen: string; children: ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  if (!role || !school) return <Closed reason="role" />;

  const hasTools = toolsFor(role, school).length > 0;
  const reason = screen === HUB ? (hasTools ? null : 'role') : whyClosed(screen, role, school);
  return reason ? <Closed reason={reason} /> : <>{children}</>;
}

function Closed({ reason }: { reason: 'role' | 'school' }) {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <EmptyState
        icon="lock-closed-outline"
        title={t('manage.closed.title')}
        description={t(`manage.closed.${reason}`)}
      />
    </View>
  );
}
