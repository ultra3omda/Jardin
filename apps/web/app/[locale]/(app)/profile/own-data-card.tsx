'use client';

import { Download, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ltr } from '@/components/admin/left-to-right';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { useExportOwnData } from '@/lib/api/profile';
import type { UserRole } from '@/lib/auth/types';

import { DeleteAccountDialog } from './delete-account-dialog';
import { ProfileSection } from './profile-section';

/** What the law gives somebody over their data: a copy, and the end of their account. */
export function OwnDataCard({ accessToken, role }: { accessToken: string; role: UserRole }) {
  const t = useTranslations('profile');
  return (
    <>
      <ProfileSection title={t('data.title')}>
        <ExportOwnData role={role} />
      </ProfileSection>
      <ProfileSection title={t('data.sensitive')}>
        <CloseAccount accessToken={accessToken} />
      </ProfileSection>
    </>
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

  return (
    <section aria-labelledby="own-data" className="space-y-3">
      {/* The button below already says it: the title is for those who go from part to part. */}
      <h3 id="own-data" className="sr-only">
        {t('download')}
      </h3>
      <p className="text-sm text-muted-foreground">{t(kindOf(role))}</p>
      <NotSaved what={t('notDownloaded')} error={error} />
      <Button variant="outline" onClick={() => mutate()} loading={isPending}>
        <Download className="h-4 w-4" aria-hidden="true" />
        {t('download')}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {file && t.rich('saved', { file, ltr })}
      </p>
    </section>
  );
}

/** Last on the page, and in red: what it does cannot be undone. */
function CloseAccount({ accessToken }: { accessToken: string }) {
  const t = useTranslations('profile');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  return (
    <section aria-labelledby="delete-account" className="space-y-3">
      <h3 id="delete-account" className="text-base font-semibold leading-6 text-foreground">
        {t('data.closing')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('data.closingText')}</p>
      <Button
        variant="outline"
        className="border-negative text-negative hover:bg-negative-soft"
        onClick={() => setIsDeleteOpen(true)}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        {t('closing.confirm')}
      </Button>
      <DeleteAccountDialog
        open={isDeleteOpen}
        accessToken={accessToken}
        onClose={() => setIsDeleteOpen(false)}
      />
    </section>
  );
}
