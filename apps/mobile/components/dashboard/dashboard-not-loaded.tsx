import { useTranslation } from 'react-i18next';

import { ErrorState } from '@klasso/ui-mobile';

/** Takes the place of what could not be read: a zero there would be taken for the truth. */
export function DashboardNotLoaded({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return <ErrorState message={t('home.notLoaded')} onRetry={onRetry} />;
}
