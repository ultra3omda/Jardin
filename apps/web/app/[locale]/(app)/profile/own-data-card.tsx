'use client';

import { Download, Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ltr } from '@/components/admin/left-to-right';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useExportOwnData } from '@/lib/api/profile';
import type { UserRole } from '@/lib/auth/types';

import { DeleteAccountDialog } from './delete-account-dialog';

/** What the law gives somebody over their data: a copy, and the end of their account. */
export function OwnDataCard({ accessToken, role }: { accessToken: string; role: UserRole }) {
  const t = useTranslations('profile');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('data.title')}</CardTitle>
        <CardDescription>{t('data.intro')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ExportOwnData role={role} />
        <section aria-labelledby="delete-account" className="space-y-2">
          <h3 id="delete-account" className="text-sm font-medium text-rose-700">
            {t('data.closing')}
          </h3>
          <p className="text-sm text-muted-foreground">{t('data.closingText')}</p>
          <Button variant="outline" onClick={() => setIsDeleteOpen(true)}>
            <Trash2 className="me-2 h-4 w-4" aria-hidden="true" />
            {t('closing.confirm')}
          </Button>
          <DeleteAccountDialog
            open={isDeleteOpen}
            accessToken={accessToken}
            onClose={() => setIsDeleteOpen(false)}
          />
        </section>
      </CardContent>
    </Card>
  );
}

/** Whose file it is: its parts are those of the API (`users/export/what-it-holds.ts`). */
function kindOf(role: UserRole): 'family' | 'employee' | 'others' {
  if (role === 'PARENT') return 'family';
  return role === 'TEACHER' || role === 'STAFF' ? 'employee' : 'others';
}

function ExportOwnData({ role }: { role: UserRole }) {
  const t = useTranslations('profile.data');
  const { mutate, data: file, error, isPending } = useExportOwnData();
  const Icon = isPending ? Loader2 : Download;

  return (
    <section aria-labelledby="own-data" className="space-y-2">
      <h3 id="own-data" className="text-sm font-medium">
        {t('download')}
      </h3>
      <p className="text-sm text-muted-foreground">{t(kindOf(role))}</p>
      <NotSaved what={t('notDownloaded')} error={error} />
      <Button variant="outline" onClick={() => mutate()} disabled={isPending}>
        <Icon className={`me-2 h-4 w-4 ${isPending ? 'animate-spin' : ''}`} aria-hidden="true" />
        {t('download')}
      </Button>
      <p role="status" className="text-sm text-ink-500">
        {file && t.rich('saved', { file, ltr })}
      </p>
    </section>
  );
}
