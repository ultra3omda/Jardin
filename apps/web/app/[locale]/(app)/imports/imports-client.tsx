'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { FormField } from '@/components/crud/form-page';
import { FileSection } from '@/components/imports/file-section';
import { useFileImport } from '@/components/imports/use-file-import';
import { ErrorRetry } from '@/components/ui/error-retry';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Skeleton } from '@/components/ui/skeleton';
import { type ImportEntity, listImportEntities, runImport } from '@/lib/api/imports';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';

import { ImportReport } from './import-report';
import { NewAccounts } from './new-accounts';

/** The lists this person may import. */
export function ImportsClient() {
  const t = useTranslations('imports');
  const locale = useLocale();
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data, error, refetch } = useQuery({
    queryKey: ['imports', 'entities', locale],
    queryFn: () => listImportEntities(requireToken(accessToken), locale),
    enabled: !!accessToken,
  });

  // Only while there is nothing else: reading the lists again must not take the report away.
  if (!data && error) {
    return <ErrorRetry message={errorText(error)} onRetry={() => void refetch()} />;
  }
  if (!data) return <Skeleton className="h-52 w-full rounded-lg" />;
  const [first] = data;
  if (!first) return <p className="text-sm text-muted-foreground">{t('none')}</p>;
  return <ImportForm lists={data} first={first} />;
}

function ImportForm({ lists, first }: { lists: ImportEntity[]; first: ImportEntity }) {
  const t = useTranslations('imports');
  const { number } = useFormats();
  const queryClient = useQueryClient();
  const [listId, setListId] = useState(first.id);
  const { label, maxRows } = lists.find(({ id }) => id === listId) ?? first;
  const state = useFileImport(
    (token, sending) => runImport(token, listId, sending),
    // Any screen of the school may show what was just added.
    () => void queryClient.invalidateQueries(),
  );
  const { report, isImporting, confirm, forget } = state;

  return (
    <div className="space-y-6">
      <FileSection list={{ id: listId, name: label }} state={state}>
        <FormField label={t('list')}>
          <select
            className={SELECT_CLASS}
            value={listId}
            disabled={isImporting}
            onChange={(event) => {
              setListId(event.target.value);
              // The file was only checked for the other list.
              forget();
            }}
          >
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.label}
              </option>
            ))}
          </select>
        </FormField>
        <p className="text-sm text-muted-foreground">{t('how', { max: number(maxRows) })}</p>
      </FileSection>
      {report && <ImportReport report={report} isImporting={isImporting} onImport={confirm} />}
      {report?.accounts && report.accounts.length > 0 && (
        <NewAccounts accounts={report.accounts} listName={label} />
      )}
    </div>
  );
}
