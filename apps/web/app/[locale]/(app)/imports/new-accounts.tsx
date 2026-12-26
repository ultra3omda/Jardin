'use client';

import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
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
    <Surface asChild className="space-y-4">
      <section>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold leading-[1.625rem] text-foreground">{t('title')}</h2>
          <p className="text-sm text-muted-foreground">{t('how')}</p>
        </div>
        <Button type="button" variant="outline" onClick={save}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('save')}
        </Button>
        <Table label={t('title')} boxClassName="max-h-96">
          <TableHead className="sticky top-0">
            {[tFields('name'), tFields('email'), tAccounts('password')].map((title) => (
              <Th key={title}>{title}</Th>
            ))}
          </TableHead>
          <TableBody>
            {accounts.map(({ email, firstName, lastName, tempPassword }) => (
              <Tr key={email}>
                <Td className="font-medium text-foreground">
                  {firstName} {lastName}
                </Td>
                <Td>
                  <bdi>{email}</bdi>
                </Td>
                <Td>
                  <code dir="ltr" className="select-all font-mono">
                    {tempPassword}
                  </code>
                </Td>
              </Tr>
            ))}
          </TableBody>
        </Table>
      </section>
    </Surface>
  );
}
