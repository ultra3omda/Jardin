'use client';

import type { Route } from 'next';

import { actionNames } from '@/components/audit/action-names';
import { JournalRow, JournalTable } from '@/components/audit/journal-table';
import { TraceDetails } from '@/components/audit/trace-details';
import { Link } from '@/i18n/routing';
import type { AuditEntry } from '@/lib/api/admin-audit';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const COLUMNS = ['Date', 'Action', 'Personne', 'École', 'Adresse IP'];

export function AuditTable({ entries }: { entries: AuditEntry[] }) {
  const terms = useSchoolTerms();
  const clock = useSchoolClock();
  const actions = actionNames(terms);
  const words = { names: {}, terms, clock, isTechnical: true };
  return (
    <JournalTable label="Journal d'audit" columns={COLUMNS}>
      {entries.map((entry) => {
        const { id, action, resource, userEmail, ip, metadata, listLengths, createdAt } = entry;
        const date = clock.show(createdAt);
        return (
          <JournalRow
            key={id}
            title={`${action}, ${date}`}
            cells={[
              <span key="date" className="whitespace-nowrap text-muted-foreground">
                {date}
              </span>,
              <div key="action">
                {actions[action] && <p>{actions[action]}</p>}
                <code className="text-xs text-muted-foreground">{action}</code>
              </div>,
              userEmail ?? '—',
              <School key="school" entry={entry} />,
              ip ?? '—',
            ]}
            details={
              <TraceDetails
                trace={{ details: { ...metadata, resource }, listLengths }}
                words={words}
                ip={null}
              />
            }
          />
        );
      })}
    </JournalTable>
  );
}

function School({ entry: { tenantId, tenantName, isDemo } }: { entry: AuditEntry }) {
  if (!tenantId || !tenantName) return <>—</>;
  return (
    <>
      <Link
        href={`/admin/tenants/${tenantId}` as Route}
        className="text-primary underline underline-offset-4"
      >
        {tenantName}
      </Link>
      {isDemo && (
        <span className="ms-2 rounded-full bg-paper-100 px-2 py-0.5 text-xs text-ink-700">
          Démonstration
        </span>
      )}
    </>
  );
}
