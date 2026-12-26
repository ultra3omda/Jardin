'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { DetailSection } from '@/components/crud/detail-page';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/routing';
import { listParentRelations, type ParentRelation } from '@/lib/api/parent-relations';
import type { StudentFile } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { LinkParentModal } from './_components/link-parent-modal';
import { StudentParents } from './_components/student-parents';

const NO_LINKS: ParentRelation[] = [];

/**
 * V3-A — The parents of a pupil. Being linked here is what gives a parent access to the file,
 * the marks and the absences; the contact address alone gives nothing.
 */
export function ParentsSection({ student }: { student: StudentFile }) {
  const t = useTranslations('students');
  const tCommon = useTranslations('common');
  const isDirection = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const canWrite = isDirection && !student.archivedAt;
  const [isLinking, setIsLinking] = useState(false);
  const { data, isLoading, isError, refetch } = useResource(
    ['parent-relations', { studentId: student.id }],
    (token) => listParentRelations(token, { studentId: student.id }),
  );
  const links = data?.items ?? NO_LINKS;

  return (
    <DetailSection
      title={t('sections.parents')}
      action={
        canWrite && (
          <Button type="button" variant="outline" onClick={() => setIsLinking(true)}>
            {t('linkParent')}
          </Button>
        )
      }
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground" role="status">
          {tCommon('loading')}
        </p>
      ) : isError ? (
        <ErrorRetry message={t('parentsNotLoaded')} onRetry={refetch} />
      ) : (
        <>
          <StudentParents student={student} links={links} canWrite={canWrite} />
          {canWrite && <UnusedContact address={student.parentEmail} links={links} />}
        </>
      )}

      {isLinking && (
        <LinkParentModal student={student} links={links} onClose={() => setIsLinking(false)} />
      )}
    </DetailSection>
  );
}

/** An address alone opens nothing: whoever reads the file must have an account, and be linked. */
function UnusedContact({ address, links }: { address?: string; links: ParentRelation[] }) {
  const t = useTranslations('students');
  if (!address || links.some((link) => link.parent?.email === address)) return null;
  return (
    // It was there with the page: nothing to interrupt a screen reader for.
    <Notice role="caution" announce={false}>
      {t.rich('unusedContact', {
        address,
        link: (chunks) => (
          <Link href="/parents" className="font-semibold underline underline-offset-2">
            {chunks}
          </Link>
        ),
      })}
    </Notice>
  );
}
