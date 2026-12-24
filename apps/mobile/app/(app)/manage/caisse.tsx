import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { EmptyState, ErrorState, colors } from '@klasso/ui-mobile';
import { AddMovementForm } from '@/components/caisse/add-movement-form';
import { CloseCaisseForm } from '@/components/caisse/close-caisse-form';
import { ClosedBanner } from '@/components/caisse/closed-banner';
import { OpenCaisseForm } from '@/components/caisse/open-caisse-form';
import { SessionSummary } from '@/components/caisse/session-summary';
import { UnsavedTill } from '@/components/caisse/unsaved-till';
import { FormScreen } from '@/components/ui/form-screen';
import { Reserved } from '@/components/ui/reserved';
import { canAccessCashRegister, useCurrentSession, type Closure } from '@/lib/api/cash-register';
import { useAuthStore } from '@/lib/auth/store';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The cash desk of the day: what comes in, what goes out, and the count of the evening. */
export default function ManageCaisseScreen() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const { data: session, isLoading, refetch } = useCurrentSession(role);
  const refreshControl = useRefreshControl(refetch);
  const [closure, setClosure] = useState<Closure | null>(null);

  if (!canAccessCashRegister(role)) return <Reserved text={t('caisse.onlyStaff')} />;

  // Until the list is read again, the cash desk that was just closed still looks open.
  const isClosed = closure !== null && closure.id === session?.id;

  return (
    <UnsavedTill>
      <FormScreen
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
        refreshControl={refreshControl}
      >
        {closure && (isClosed || !session) ? <ClosedBanner result={closure} /> : null}

        {isLoading ? (
          <ActivityIndicator color={colors.ambre[500]} style={{ marginTop: 24 }} />
        ) : session === undefined ? (
          <ErrorState message={t('caisse.notLoaded')} onRetry={() => void refetch()} />
        ) : session === null ? (
          <OpenCaisseForm />
        ) : isClosed ? (
          <EmptyState
            icon="checkmark-done-outline"
            title={t('caisse.closed')}
            description={t('caisse.closedText')}
          />
        ) : (
          <>
            <SessionSummary session={session} />
            <AddMovementForm sessionId={session.id} />
            <CloseCaisseForm session={session} onClosed={setClosure} />
          </>
        )}
      </FormScreen>
    </UnsavedTill>
  );
}
