import { useTranslation } from 'react-i18next';

import { ErrorState } from '@klasso/ui-mobile';
import { ApiError } from '@/lib/api/client';

const NOT_FOUND = 404;

interface StudentFileErrorProps {
  error: Error | null;
  onRetry: () => void;
}

/** The file of a pupil did not come: there is none, or asking again may bring it. */
export function StudentFileError({ error, onRetry }: StudentFileErrorProps) {
  const { t } = useTranslation();
  const isUnknown = !error || (error instanceof ApiError && error.status === NOT_FOUND);
  if (isUnknown) return <ErrorState message={t('students.unknown')} />;
  return <ErrorState message={t('students.fileNotLoaded')} onRetry={onRetry} />;
}
