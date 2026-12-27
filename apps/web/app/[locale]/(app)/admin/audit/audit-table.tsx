'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { actionName } from '@/components/audit/action-names';
import { JournalDate, JournalRow, JournalTable } from '@/components/audit/journal-table';
import { TraceDetails } from '@/components/audit/trace-details';
import { useWords } from '@/components/audit/use-words';
import { Link } from '@/i18n/routing';
import type { AuditEntry } from '@/lib/api/admin-audit';

export function AuditTable({ entries }: { entries: AuditEntry[] }) {
  const words = useWords();
  const { t, formats } = words;
  return (
    <JournalTable
      label={t('platform.title')}
      columns={[t('date'), t('action'), t('person'), t('platform.school'), t('ip')]}
    >
      {entries.map((entry) => {
        const { id, action, resource, userEmail, ip, metadata, listLengths, createdAt } = entry;
        const { tenantId, tenantName } = entry;
        const name = actionName(action, t);
        const date = formats.moment(createdAt);
        const names: Record<string, string> =
          tenantId && tenantName ? { [tenantId]: tenantName } : {};
        return (
          <JournalRow
            key={id}
            action={name}
            date={date}
            cells={[
              <JournalDate key="date">{date}</JournalDate>,
              <div key="action">
                {name !== action && <p>{name}</p>}
                <code lang="en" dir="ltr" className="text-sm text-muted-foreground">
                  {action}
                </code>
              </div>,
              userEmail ?? '—',
              <School key="school" entry={entry} />,
              ip ?? '—',
            ]}
            details={
              <TraceDetails
                trace={{ action, details: { ...metadata, resource }, listLengths }}
                words={{ ...words, names, isTechnical: true }}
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
  const t = useTranslations('activityJournal');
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
        <span className="ms-2 inline-flex min-h-6 items-center rounded-full bg-sunken px-2.5 text-xs font-semibold text-muted-foreground">
          {t('platform.demo')}
        </span>
      )}
    </>
  );
}
