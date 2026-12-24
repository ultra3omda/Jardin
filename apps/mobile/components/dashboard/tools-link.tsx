import { useTranslation } from 'react-i18next';

import type { TenantType, UserRole } from '@/lib/auth/types';
import { listOf } from '@/lib/i18n/punctuation';
import { toolsFor } from '@/lib/manage-tools';
import { useToolTexts } from '@/lib/use-tool-texts';
import { WayIn } from './way-in';

const HUB = '/(app)/manage';
/** As many names as fit on two lines. */
const NAMED = 5;

/** The way to every screen of someone that has no tab. */
export function ToolsLink({ role, school }: { role: UserRole; school: TenantType }) {
  const { t } = useTranslation();
  const textsOf = useToolTexts();
  const tools = toolsFor(role, school);
  if (tools.length === 0) return null;
  return (
    <WayIn
      icon="grid-outline"
      title={role === 'SCHOOL_ADMIN' ? t('manage.run') : t('manage.myTools')}
      detail={listOf(tools.slice(0, NAMED).map((tool) => textsOf(tool).title))}
      route={HUB}
    />
  );
}
