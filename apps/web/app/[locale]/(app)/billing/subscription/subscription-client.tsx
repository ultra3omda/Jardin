'use client';

import { STATUS_ROLE, type StatusRole } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { mailToSupport } from '@/components/ui/mail-to-support';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { STATUS_SOFT_CLASS, StatusChip } from '@/components/ui/status-chip';
import { StatusIcon } from '@/components/ui/status-icon';
import { ApiError } from '@/lib/api/api-error';
import { useOrder, useSubscription, type OrderStatus, type Subscription } from '@/lib/api/payments';
import { SUPPORT_EMAIL } from '@/lib/config/contact';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

/**
 * What each answer of the bank means, as the table of the statuses ranges a payment
 * (`STATUS_ROLE.payment`).
 */
const ORDER_ROLE = STATUS_ROLE.payment satisfies Record<OrderStatus, StatusRole>;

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
    return (
      <Answer
        role="caution"
        title={t('unknown')}
        text={t('unknownText', { email: SUPPORT_EMAIL })}
      />
    );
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
      return <Answer role={ORDER_ROLE.PAID} title={t('paid')} text={t('paidText')} />;
    case 'FAILED':
      return <Answer role={ORDER_ROLE.FAILED} title={t('refused')} text={t('refusedText')} />;
    case 'REFUNDED':
      return <Answer role={ORDER_ROLE.REFUNDED} title={t('refunded')} text={t('refundedText')} />;
    case 'PENDING':
      return (
        <Answer role={ORDER_ROLE.PENDING} title={t('pending')} text={t('pendingText')}>
          <Button type="button" disabled={isAsking} onClick={onAskAgain}>
            {isAsking ? tCommon('pleaseWait') : t('checkAgain')}
          </Button>
        </Answer>
      );
  }
}

interface AnswerProps {
  /** What the answer of the bank means: done, to watch, needs an action, no follow-up. */
  role: StatusRole;
  title: string;
  text: string;
  /** What can be done about it. */
  children?: ReactNode;
}

/**
 * What the bank said of a payment, in the colour and with the shape of what it means. Its words
 * are those of before: only the frame around them is drawn by the design system.
 */
function Answer({ role, title, text, children }: AnswerProps) {
  return (
    <section
      role="status"
      data-status={role}
      className={cn('flex items-start gap-3 rounded-md px-4 py-4', STATUS_SOFT_CLASS[role])}
    >
      <StatusIcon role={role} className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0 space-y-2">
        <h2 className="text-base font-semibold leading-6">{title}</h2>
        <p className="text-sm">{text}</p>
        {children}
      </div>
    </section>
  );
}

function CurrentPlan({ order, isAsking }: { order?: OrderStatus; isAsking: boolean }) {
  const t = useTranslations('subscription');
  const { data: plan, isPending, refetch } = useSubscription({ order, enabled: !isAsking });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">{t('yours')}</h2>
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
    {
      label: t('state'),
      value: (
        <StatusChip domain="subscription" value={status}>
          {t(`states.${status}`)}
        </StatusChip>
      ),
    },
    { label: t('until'), value: currentPeriodEnd && day(currentPeriodEnd) },
  ];
  return (
    <dl className="grid gap-4 border-y border-hairline py-4 text-sm sm:grid-cols-3">
      {facts.map(({ label, value }) =>
        value ? (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-semibold tabular-nums text-foreground">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
