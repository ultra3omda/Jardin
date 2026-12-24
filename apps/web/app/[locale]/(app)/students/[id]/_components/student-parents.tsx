'use client';

import { whose } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { useEmailText } from '@/components/accounts/use-email-text';
import { WriteButton } from '@/components/messages/write-button';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PhoneLink } from '@/components/ui/phone-link';
import {
  deleteParentRelation,
  updateParentRelation,
  type ParentRelation,
} from '@/lib/api/parent-relations';
import type { StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

interface Props {
  student: StudentFile;
  links: ParentRelation[];
  canWrite: boolean;
}

/** The linked parents, and how to change who they are to the school. */
export function StudentParents({ student, links, canWrite }: Props) {
  const t = useSchoolTexts('students');
  const tCommon = useTranslations('common');
  // Families never write to each other: the messages would refuse it.
  const isOfTheSchool = useAuthStore((s) => s.user?.role !== 'PARENT');
  const [leaving, setLeaving] = useState<ParentRelation | null>(null);
  const unlink = useLinkAction(deleteParentRelation, () => setLeaving(null));
  const makePrincipal = useLinkAction((token, id) =>
    updateParentRelation(token, id, { isPrimaryContact: true }),
  );
  const hasPrincipal = links.some((link) => link.isPrimaryContact && isOpen(link));

  if (links.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('noParent')}</p>;
  }
  return (
    <>
      {canWrite && !hasPrincipal && (
        <p className="text-sm text-muted-foreground">{t('noMainContact')}</p>
      )}
      <ul className="divide-y">
        {links.map((link) => (
          <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <LinkedParent link={link} />
            <div className="flex flex-wrap gap-1">
              {isOfTheSchool && isOpen(link) && (
                <WriteButton to={link.parentUserId} name={nameOf(link)} variant="ghost" />
              )}
              {canWrite && !hasPrincipal && isOpen(link) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t('makeMainContact', { name: nameOf(link) })}
                  disabled={makePrincipal.isPending}
                  onClick={() => makePrincipal.mutate(link.id)}
                >
                  {t('mainContact')}
                </Button>
              )}
              {canWrite && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  aria-label={tCommon('labelled', { label: t('unlink'), value: nameOf(link) })}
                  onClick={() => setLeaving(link)}
                >
                  {t('unlink')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={leaving !== null}
        title={t('unlinkQuestion', { name: leaving ? nameOf(leaving) : '' })}
        description={t('unlinkText', whose(student.firstName))}
        confirmLabel={t('unlink')}
        destructive
        loading={unlink.isPending}
        onConfirm={() => leaving && unlink.mutate(leaving.id)}
        onCancel={() => setLeaving(null)}
      />
    </>
  );
}

function LinkedParent({ link }: { link: ParentRelation }) {
  const t = useTranslations('students');
  const emailText = useEmailText();
  const { email: address, phone } = link.parent ?? {};
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold"
      >
        {nameOf(link).charAt(0).toUpperCase()}
      </span>
      <div>
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span>{nameOf(link)}</span>
          {!isOpen(link) ? (
            <ClosedAccountBadge />
          ) : (
            link.isPrimaryContact && <Badge>{t('mainContact')}</Badge>
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t(`relations.${link.relationType}`)}
        </p>
        {address && (
          <p className="mt-0.5 break-all text-xs text-muted-foreground">{emailText(address)}</p>
        )}
        {phone && (
          <p className="mt-0.5 text-xs">
            <PhoneLink number={phone} />
          </p>
        )}
      </div>
    </div>
  );
}

function Badge({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      {children}
    </span>
  );
}

const isOpen = (link: ParentRelation) => link.parent?.isActive !== false;
const nameOf = ({ parent }: ParentRelation) => `${parent?.firstName} ${parent?.lastName}`;

/** One change to a link. `parentEmail` follows the links, so the file is read again too. */
function useLinkAction(
  send: (token: string, linkId: string) => Promise<unknown>,
  onSettled?: () => void,
) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorText = useErrorMessage();
  return useMutation({
    mutationFn: (linkId: string) => send(requireToken(accessToken), linkId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['parent-relations'] });
      void queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (error) => toast.error(errorText(error)),
    onSettled,
  });
}
