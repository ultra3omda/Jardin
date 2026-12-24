import { Component, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '@klasso/ui-mobile';
import { reportError } from '@/lib/log';

/**
 * Around each page: one that breaks is replaced by an explanation, and the rest of the app goes
 * on working. React only offers this to a class.
 */
export class ScreenBoundary extends Component<{ children: ReactNode }, { isBroken: boolean }> {
  state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  componentDidCatch(error: unknown) {
    reportError('screen', error);
  }

  render() {
    if (!this.state.isBroken) return this.props.children;
    return <BrokenScreen onRetry={() => this.setState({ isBroken: false })} />;
  }
}

function BrokenScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <ErrorState message={t('common.brokenPage')} retryLabel={t('common.retry')} onRetry={onRetry} />
  );
}
