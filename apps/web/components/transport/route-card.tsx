'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { PhoneLink } from '@/components/ui/phone-link';
import { StatusChip } from '@/components/ui/status-chip';
import type { BusRoute, BusStop } from '@/lib/api/transport';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

export type RouteAction = 'addStop' | 'edit' | 'delete';

export interface RouteCardProps {
  route: BusRoute;
  /** Left out for those who only read. */
  onAsk?: (action: RouteAction) => void;
  onRemoveStop?: (stop: BusStop) => void;
}

/** A bus line: who drives it and when, then its stops in the order the bus makes them. */
export function RouteCard({ route, onAsk, onRemoveStop }: RouteCardProps) {
  const t = useSchoolTexts('transport');
  const tCommon = useTranslations('common');
  const tStudents = useSchoolTexts('students');
  const named = (label: string) => tCommon('labelled', { label, value: route.name });
  const actions: { action: RouteAction; label: string }[] = [
    { action: 'addStop', label: t('addStop') },
    { action: 'edit', label: tCommon('edit') },
    { action: 'delete', label: tCommon('delete') },
  ];
  return (
    <Surface asChild>
      <article className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold leading-6 text-foreground">{route.name}</h2>
            <p className="text-sm tabular-nums text-muted-foreground">
              {tStudents('count', { count: route.assignmentCount })}
            </p>
          </div>
          <StatusChip domain="route" value={route.status}>
            {t(`status.${route.status}`)}
          </StatusChip>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Fact term={t('driver')} className="col-span-2">
            <span className="font-medium">{route.driverName ?? '—'}</span>
            {route.driverPhone && (
              <>
                {' · '}
                <PhoneLink number={route.driverPhone} />
              </>
            )}
          </Fact>
          <Fact term={t('departure')}>
            <span className="tabular-nums">{route.departureTime}</span>
          </Fact>
          <Fact term={t('return')}>
            <span className="tabular-nums">{route.returnTime ?? '—'}</span>
          </Fact>
          <Fact term={t('plate')} className="col-span-2">
            <bdi className="tabular-nums">{route.vehiclePlate ?? '—'}</bdi>
          </Fact>
        </dl>
        <div>
          <h3 className="mb-2 text-sm text-muted-foreground">{t('stops')}</h3>
          <StopThread stops={route.stops} onRemove={onRemoveStop} />
        </div>
        {onAsk && (
          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            {actions.map(({ action, label }) => (
              <Button
                key={action}
                variant="outline"
                size="sm"
                aria-label={named(label)}
                onClick={() => onAsk(action)}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </article>
    </Surface>
  );
}

function Fact({
  term,
  className,
  children,
}: {
  term: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-muted-foreground">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

interface StopThreadProps {
  stops: BusStop[];
  onRemove?: (stop: BusStop) => void;
}

/** The stops along one line, each a station on a thread: the drawing of the day of a child. */
function StopThread({ stops, onRemove }: StopThreadProps) {
  const t = useTranslations('transport');
  const tCommon = useTranslations('common');
  if (stops.length === 0) return <p className="text-sm text-muted-foreground">{t('noStop')}</p>;
  return (
    <ol className="relative ps-6 before:absolute before:inset-y-3 before:start-[5px] before:w-px before:bg-hairline">
      {stops.map((stop) => (
        <li key={stop.id} className="relative flex min-h-9 items-center justify-between gap-2">
          <span
            aria-hidden="true"
            className="absolute -start-6 top-1/2 h-[11px] w-[11px] -translate-y-1/2 rounded-full border-2 border-primary bg-card"
          />
          <span className="text-sm tabular-nums">
            {stop.pickupTime ? t('stopAt', { name: stop.name, time: stop.pickupTime }) : stop.name}
          </span>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-9 shrink-0 px-0 text-muted-foreground hover:text-negative"
              aria-label={tCommon('labelled', { label: tCommon('delete'), value: stop.name })}
              onClick={() => onRemove(stop)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}
