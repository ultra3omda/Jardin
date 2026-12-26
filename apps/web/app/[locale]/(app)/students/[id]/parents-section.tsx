'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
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
  const titleId = useId();
  const isDirection = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const canWrite = isDirection && !student.archivedAt;
  const [isLinking, setIsLinking] = useState(false);
  const { data, isLoading, isError, refetch } = useResource(
    ['parent-relations', { studentId: student.id }],
    (token) => listParentRelations(token, { studentId: student.id }),
  );
  const links = data?.items ?? NO_LINKS;

  return (
    <section aria-labelledby={titleId} className="space-y-4 rounded-lg border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg font-semibold">
          {t('sections.parents')}
        </h2>
        {canWrite && (
          <Button type="button" variant="outline" size="sm" onClick={() => setIsLinking(true)}>
            {t('linkParent')}
          </Button>
        )}
      </div>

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
    </section>
  );
}

/** An address alone opens nothing: whoever reads the file must have an account, and be linked. */
function UnusedContact({ address, links }: { address?: string; links: ParentRelation[] }) {
  const t = useTranslations('students');
  if (!address || links.some((link) => link.parent?.email === address)) return null;
  return (
    <p className="rounded-md border border-caution-dot/40 bg-caution-soft px-4 py-3 text-sm text-accent-foreground">
      {t.rich('unusedContact', {
        address,
        link: (chunks) => (
          <Link href="/parents" className="font-medium underline">
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}
