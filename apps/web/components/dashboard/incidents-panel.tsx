'use client';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { listOpenIncidents } from '@/lib/api/dashboard';
import { useSchoolClock } from '@/lib/api/school-clock';
import type { SecurityIncident, SecurityIncidentType } from '@/lib/api/security';
import { useResource } from '@/lib/hooks/use-resource';

import { AndOthers, NothingYet, Panel } from './panel';

const SHOWN = 5;

const TYPES: Record<SecurityIncidentType, string> = {
  INTRUSION: 'Intrusion',
  THEFT: 'Vol',
  INJURY: 'Blessure',
  FIRE: 'Incendie',
  OTHER: 'Autre',
};

/** The security incidents that nobody closed yet. */
export function IncidentsPanel() {
  return (
    <Panel title="Incidents en cours" link={{ label: 'Voir tout', href: '/security' }}>
      <OpenIncidents />
    </Panel>
  );
}

function OpenIncidents() {
  const { data, isError, refetch } = useResource(['security-incidents', 'open'], (token) =>
    listOpenIncidents(token, SHOWN),
  );

  if (!data && isError) {
    return <ErrorRetry message="Impossible de charger les incidents." onRetry={refetch} />;
  }
  if (!data) return <Skeleton className="h-24" />;
  if (data.total === 0) return <NothingYet>Aucun incident en cours.</NothingYet>;
  return (
    <>
      <ul className="space-y-2">
        {data.items.map((incident) => (
          <Incident key={incident.id} {...incident} />
        ))}
      </ul>
      <AndOthers shown={data.items.length} total={data.total} />
    </>
  );
}

function Incident({ type, description, location, occurredAt }: SecurityIncident) {
  const clock = useSchoolClock();
  const facts = [TYPES[type], location, clock.show(occurredAt)].filter(Boolean);
  return (
    <li className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
      <p className="line-clamp-2 break-words text-sm font-medium text-ink-900">{description}</p>
      <p className="text-xs text-ink-500">{facts.join(', ')}</p>
    </li>
  );
}
