import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '@klasso/ui-mobile';
import { reportCrash } from '@/lib/crash-report';

interface Props {
  /** The route of the page, as its file is named: « students/[id] ». */
  screen: string;
  children: ReactNode;
}

/**
 * Around each page: one that breaks is replaced by an explanation, and the rest of the app goes
 * on working. React only offers this to a class.
 */
export class ScreenBoundary extends Component<Props, { isBroken: boolean }> {
  state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  componentDidCatch(error: unknown, { componentStack }: ErrorInfo) {
    reportCrash(error, this.props.screen, componentStack);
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
