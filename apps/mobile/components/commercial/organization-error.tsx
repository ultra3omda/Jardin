import { useTranslation } from 'react-i18next';

import { ErrorState } from '@klasso/ui-mobile';
import { ApiError } from '@/lib/api/client';

const NOT_FOUND = 404;

interface OrganizationErrorProps {
  error: Error | null;
  onRetry: () => void;
}

/** A school did not come: it is not there for this person, or asking again may bring it. */
export function OrganizationError({ error, onRetry }: OrganizationErrorProps) {
  const { t } = useTranslation();
  const { status, code } = error instanceof ApiError ? error : {};
  if (code === 'ORGANIZATION_NOT_OWNED') return <ErrorState message={t('sales.one.notTheirs')} />;
  if (!error || status === NOT_FOUND) return <ErrorState message={t('sales.one.unknown')} />;
  return <ErrorState message={t('sales.one.notLoaded')} onRetry={onRetry} />;
}
