'use client';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** The title of the list, and the two ways to add pupils to it. */
export function StudentsHeader() {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const canWrite = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  return (
    <PageHeader
      title={tFields('students')}
      description={t('intro')}
      actions={
        canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/students/bulk-import">{t('importFile')}</Link>
            </Button>
            <Button asChild>
              <Link href="/students/new">{t('new')}</Link>
            </Button>
          </div>
        )
      }
    />
  );
}
