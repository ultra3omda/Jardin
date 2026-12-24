'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { mailToSupport } from '@/components/ui/mail-to-support';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api/api-error';
import { useOrder, useSubscription, type OrderStatus, type Subscription } from '@/lib/api/payments';
import { SUPPORT_EMAIL } from '@/lib/config/contact';
import { useFormats } from '@/lib/i18n/use-formats';

/** An order that was never made, or that is not even written like one. */
const UNKNOWN_ORDER: readonly number[] = [400, 404];

/** What the bank says of a payment, when it was sent from there, then the plan of the school. */
export function SubscriptionClient({ order }: { order?: string }) {
  const t = useTranslations('subscription');
  const payment = useOrder(order);
  const isAsking = Boolean(order) && payment.isPending;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t('title')} />
      {order && <PaymentResult payment={payment} />}
      <CurrentPlan order={payment.data?.status} isAsking={isAsking} />
    </div>
  );
}

function PaymentResult({ payment }: { payment: ReturnType<typeof useOrder> }) {
  const t = useTranslations('subscription');
  const { data, error, isPending, isFetching, refetch } = payment;
  if (isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('checking')}
      </p>
    );
  }
  if (data) {
    return <Said status={data.status} isAsking={isFetching} onAskAgain={() => void refetch()} />;
  }
  if (error instanceof ApiError && UNKNOWN_ORDER.includes(error.status)) {
    return <Notice title={t('unknown')} text={t('unknownText', { email: SUPPORT_EMAIL })} />;
  }
  return <ErrorRetry message={t('notChecked')} onRetry={() => void refetch()} />;
}

interface SaidProps {
  status: OrderStatus;
  isAsking: boolean;
  onAskAgain: () => void;
}

function Said({ status, isAsking, onAskAgain }: SaidProps) {
  const t = useTranslations('subscription');
  const tCommon = useTranslations('common');
  switch (status) {
    case 'PAID':
      return <Notice title={t('paid')} text={t('paidText')} />;
    case 'FAILED':
      return <Notice title={t('refused')} text={t('refusedText')} />;
    case 'REFUNDED':
      return <Notice title={t('refunded')} text={t('refundedText')} />;
    case 'PENDING':
      return (
        <Notice title={t('pending')} text={t('pendingText')}>
          <Button type="button" disabled={isAsking} onClick={onAskAgain}>
            {isAsking ? tCommon('pleaseWait') : t('checkAgain')}
          </Button>
        </Notice>
      );
  }
}

interface NoticeProps {
  title: string;
  text: string;
  /** What can be done about it. */
  children?: ReactNode;
}

function Notice({ title, text, children }: NoticeProps) {
  return (
    <section role="status" className="space-y-3 rounded-lg border border-border bg-white p-6">
      <h2 className="text-lg font-semibold text-navy-900">{title}</h2>
      <p className="text-sm">{text}</p>
      {children}
    </section>
  );
}

function CurrentPlan({ order, isAsking }: { order?: OrderStatus; isAsking: boolean }) {
  const t = useTranslations('subscription');
  const { data: plan, isPending, refetch } = useSubscription({ order, enabled: !isAsking });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-navy-900">{t('yours')}</h2>
      {plan ? (
        <PlanFacts plan={plan} />
      ) : isPending ? (
        <Skeleton className="h-20 w-full" />
      ) : (
        <ErrorRetry message={t('notLoaded')} onRetry={() => void refetch()} />
      )}
    </section>
  );
}

function PlanFacts({ plan: { planName, status, currentPeriodEnd } }: { plan: Subscription }) {
  const t = useTranslations('subscription');
  const { day } = useFormats();
  if (!status) {
    return (
      <div className="space-y-1 text-sm">
        <p>{t('none')}</p>
        <p>{t.rich('noneText', { email: SUPPORT_EMAIL, mail: mailToSupport })}</p>
      </div>
    );
  }
  const facts = [
    { label: t('plan'), value: planName },
    { label: t('state'), value: t(`states.${status}`) },
    { label: t('until'), value: currentPeriodEnd && day(currentPeriodEnd) },
  ];
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-3">
      {facts.map(({ label, value }) =>
        value ? (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-semibold text-navy-900">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
