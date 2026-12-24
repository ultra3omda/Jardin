'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { NewAccount } from '@/lib/api/imports';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { downloadCsv, toCsv } from '@/lib/ui/export-csv';

interface Props {
  accounts: NewAccount[];
  /** The list the people come from, as the person reads it. */
  listName: string;
}

/** The server gives these passwords once: leaving the page loses them. */
export function NewAccounts({ accounts, listName }: Props) {
  const t = useTranslations('imports.passwords');
  const tFields = useSchoolTexts('fields');
  const tAccounts = useTranslations('accounts');
  const save = () =>
    downloadCsv(
      `${t('file', { list: listName })}.csv`,
      toCsv(accounts, [
        { header: tFields('firstName'), value: ({ firstName }) => firstName },
        { header: tFields('lastName'), value: ({ lastName }) => lastName },
        { header: tFields('email'), value: ({ email }) => email },
        { header: tAccounts('password'), value: ({ tempPassword }) => tempPassword },
      ]),
    );
  return (
    <section className="space-y-4 rounded-lg border bg-card p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t('title')}</h2>
        <p className="text-sm text-muted-foreground">{t('how')}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={save}>
        {t('save')}
      </Button>
      <div
        className="relative max-h-96 overflow-auto rounded border"
        tabIndex={0}
        role="group"
        aria-label={t('title')}
      >
        <table className="min-w-full text-sm" aria-label={t('title')}>
          <thead className="sticky top-0 bg-muted">
            <tr>
              {[tFields('name'), tFields('email'), tAccounts('password')].map((title) => (
                <th
                  key={title}
                  scope="col"
                  className="px-3 py-2 text-start text-xs font-semibold text-muted-foreground"
                >
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {accounts.map(({ email, firstName, lastName, tempPassword }) => (
              <tr key={email}>
                <td className="px-3 py-2 font-medium">
                  {firstName} {lastName}
                </td>
                <td className="px-3 py-2">
                  <bdi>{email}</bdi>
                </td>
                <td className="px-3 py-2">
                  <code dir="ltr" className="select-all">
                    {tempPassword}
                  </code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
