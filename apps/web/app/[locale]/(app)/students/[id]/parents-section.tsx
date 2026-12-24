'use client';

import type { Route } from 'next';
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
          Parents et tuteurs
        </h2>
        {canWrite && (
          <Button type="button" variant="outline" size="sm" onClick={() => setIsLinking(true)}>
            Lier un parent
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Chargement…
        </p>
      ) : isError ? (
        <ErrorRetry message="Impossible de charger les parents." onRetry={refetch} />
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
  if (!address || links.some((link) => link.parent?.email === address)) return null;
  return (
    <p className="rounded-md border border-ambre-300 bg-accent px-4 py-3 text-sm text-accent-foreground">
      L’adresse de contact {address} n’est celle d’aucun parent lié : elle ne donne pas accès à la
      fiche. Liez son compte, ou créez-le dans la page{' '}
      <Link href={'/parents' as Route} className="font-medium underline">
        Parents
      </Link>
      , il sera lié tout seul.
    </p>
  );
}
