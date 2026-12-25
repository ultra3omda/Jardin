'use client';

import { useTranslations } from 'next-intl';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { listOpenIncidents } from '@/lib/api/dashboard';
import type { SecurityIncident } from '@/lib/api/security';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';

import { AndOthers, NothingYet, Panel } from './panel';

const SHOWN = 5;

/** What was typed keeps its own direction in a line of ours: « incendie, الساحة, 22 déc. ». */
const isolated = (typed: string) => `\u2068${typed}\u2069`;

/** The security incidents that nobody closed yet. */
export function IncidentsPanel() {
  const t = useTranslations('home.incidents');
  return (
    <Panel title={t('title')} link={{ label: t('view'), href: '/security' }}>
      <OpenIncidents />
    </Panel>
  );
}

function OpenIncidents() {
  const t = useTranslations('home');
  const tSecurity = useTranslations('security');
  const { data, isError, refetch } = useResource(['security-incidents', 'open'], (token) =>
    listOpenIncidents(token, SHOWN),
  );

  if (!data && isError) {
    return <ErrorRetry message={tSecurity('incidentsNotLoaded')} onRetry={refetch} />;
  }
  if (!data) return <Skeleton className="h-24" />;
  if (data.total === 0) return <NothingYet>{t('incidents.none')}</NothingYet>;
  return (
    <>
      <ul className="space-y-2">
        {data.items.map((incident) => (
          <Incident key={incident.id} {...incident} />
        ))}
      </ul>
      <AndOthers
        shown={data.items.length}
        total={data.total}
        say={(count) => t('andOthers.incidents', { count })}
      />
    </>
  );
}

function Incident({ type, description, location, occurredAt }: SecurityIncident) {
  const tSecurity = useTranslations('security');
  const { list, moment } = useFormats();
  const facts = [
    tSecurity(`types.${type}`),
    location && isolated(location),
    moment(occurredAt),
  ].filter((fact) => fact !== null);
  return (
    <li className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
      <p dir="auto" className="line-clamp-2 break-words text-sm font-medium text-ink-900">
        {description}
      </p>
      <p className="text-xs text-ink-500">{list(facts)}</p>
    </li>
  );
}
