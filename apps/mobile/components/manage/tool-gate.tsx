import type { ReactNode } from 'react';
import { View } from 'react-native';

import { EmptyState, colors } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { toolsFor, whyClosed } from '@/lib/manage-tools';

const REASONS = {
  role: 'Cet écran n’est pas ouvert à votre compte. Demandez à la direction si vous en avez besoin.',
  school: 'Un jardin d’enfants n’utilise pas cet écran.',
} as const;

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

function Closed({ reason }: { reason: keyof typeof REASONS }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <EmptyState icon="lock-closed-outline" title="Accès réservé" description={REASONS[reason]} />
    </View>
  );
}
