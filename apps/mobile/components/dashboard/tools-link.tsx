import { useTranslation } from 'react-i18next';

import type { TenantType, UserRole } from '@/lib/auth/types';
import { listOf } from '@/lib/i18n/punctuation';
import { toolsFor } from '@/lib/manage-tools';
import { hasTabFor } from '@/lib/tabs';
import { WayIn } from './way-in';

const HUB = '/(app)/manage';
/** As many names as fit on two lines. */
const NAMED = 5;

/**
 * The way to the tools of those whose bar has no room for them. The direction and the teachers
 * have the tab « Plus » for it: a second way on their first screen would only repeat it
 * (pages/accueil-direction.md).
 */
export function ToolsLink({ role, school }: { role: UserRole; school: TenantType }) {
  const { t } = useTranslation();
  const tools = toolsFor(role, school);
  if (tools.length === 0 || hasTabFor(role, 'manage')) return null;
  return (
    <WayIn
      icon="grid"
      title={t('manage.myTools')}
      detail={listOf(tools.slice(0, NAMED).map((tool) => t(`manage.entries.${tool}.title`)))}
      route={HUB}
    />
  );
}
