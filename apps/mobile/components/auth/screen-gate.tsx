import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { ClosedScreen } from '@/components/ui/closed-screen';
import { useAuthStore } from '@/lib/auth/store';
import { whyScreenClosed } from '@/lib/screen-readers';

/**
 * Opens a screen to those it is made for. The others came by a link that somebody gave them: they
 * are told whose it is, instead of reading that it could not be loaded.
 */
export function ScreenGate({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const reason = role && whyScreenClosed(path, role, school);
  return reason ? <ClosedScreen text={t(`shell.closed.${reason}`)} /> : <>{children}</>;
}
