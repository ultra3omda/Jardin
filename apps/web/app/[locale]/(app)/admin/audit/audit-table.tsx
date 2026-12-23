'use client';

import type { Route } from 'next';

import { actionNames } from '@/components/audit/action-names';
import { JournalDate, JournalRow, JournalTable } from '@/components/audit/journal-table';
import { PLATFORM_ACTION_NAMES } from '@/components/audit/platform-action-names';
import { TraceDetails } from '@/components/audit/trace-details';
import { Link } from '@/i18n/routing';
import type { AuditEntry } from '@/lib/api/admin-audit';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const COLUMNS = ['Date', 'Action', 'Personne', 'École', 'Adresse IP'];

export function AuditTable({ entries }: { entries: AuditEntry[] }) {
  const terms = useSchoolTerms();
  const clock = useSchoolClock();
  const actions = { ...actionNames(terms), ...PLATFORM_ACTION_NAMES };
  return (
    <JournalTable label="Journal d'audit" columns={COLUMNS}>
      {entries.map((entry) => {
        const { id, action, resource, userEmail, ip, metadata, listLengths, createdAt } = entry;
        const { tenantId, tenantName } = entry;
        const date = clock.show(createdAt);
        const names: Record<string, string> =
          tenantId && tenantName ? { [tenantId]: tenantName } : {};
        return (
          <JournalRow
            key={id}
            title={`${action}, ${date}`}
            cells={[
              <JournalDate key="date">{date}</JournalDate>,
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
                words={{ names, terms, clock, isTechnical: true }}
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
