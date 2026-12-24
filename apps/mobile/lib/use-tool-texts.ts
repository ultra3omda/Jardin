import { useTranslation } from 'react-i18next';

import { useAuthStore } from '@/lib/auth/store';
import type fr from '@/lib/i18n/locales/fr';
import type { Tool } from '@/lib/manage-hub';

type SaidOtherwise = keyof (typeof fr)['manage']['nursery'];

/** The tools whose name or description speaks of pupils, classes or teachers. */
const SAID_OTHERWISE = {
  directory: true,
  students: true,
  classes: true,
  observations: true,
} as const satisfies Record<SaidOtherwise, true>;

const isSaidOtherwise = (tool: Tool): tool is SaidOtherwise => tool in SAID_OTHERWISE;

/** The name of a tool and what it is for, in the words of the school. */
export function useToolTexts(): (tool: Tool) => { title: string; text: string } {
  const { t } = useTranslation();
  const isNursery = useAuthStore((s) => s.tenant?.type) === 'KINDERGARTEN';
  return (tool) =>
    isNursery && isSaidOtherwise(tool)
      ? { title: t(`manage.nursery.${tool}.title`), text: t(`manage.nursery.${tool}.text`) }
      : { title: t(`manage.entries.${tool}.title`), text: t(`manage.entries.${tool}.text`) };
}
