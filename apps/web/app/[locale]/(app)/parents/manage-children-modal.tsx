'use client';

import { whose } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { ConfirmAction } from '@/components/crud/confirm-action';
import { FormField } from '@/components/crud/form-page';
import { StudentPicker } from '@/components/pickers/student-picker';
import { RelationOptions } from '@/components/students/relation-options';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  createParentRelation,
  deleteParentRelation,
  listParentRelations,
  type ParentRelation,
  type RelationType,
} from '@/lib/api/parent-relations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** What the screens show of a link: the file of the child has the address of the parent. */
const LINK_DATA = ['parent-relations', 'student', 'students'];

interface Props {
  parent: { id: string; firstName: string; lastName: string };
  onClose: () => void;
}

/** The children a parent follows. The file of a child offers the same from its side. */
export function ManageChildrenModal({ parent, onClose }: Props) {
  const t = useSchoolTexts('parents');
  const tCommon = useTranslations('common');
  const link = useLinkChild();
  return (
    <Modal
      open
      title={t('childrenOf', whose(`${parent.firstName} ${parent.lastName}`))}
      description={t('childrenText')}
      onClose={onClose}
      isBusy={link.isPending}
    >
      <div className="space-y-6">
        <Children parent={parent} />
        <LinkChild parentUserId={parent.id} link={link} />
      </div>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={link.isPending}>
          {tCommon('close')}
        </Button>
      </ModalActions>
    </Modal>
  );
}

function Children({ parent }: Pick<Props, 'parent'>) {
  const [leaving, setLeaving] = useState<ParentRelation | null>(null);
  const { data, isError, refetch } = useResource(
    ['parent-relations', { parentUserId: parent.id }],
    (token) => listParentRelations(token, { parentUserId: parent.id }),
  );
  const t = useSchoolTexts('parents');
  const tStudents = useSchoolTexts('students');
  const tCommon = useTranslations('common');
  const { list } = useFormats();

  if (isError) return <ErrorRetry message={t('childrenNotLoaded')} onRetry={refetch} />;
  if (!data) return <Skeleton className="h-16 w-full" />;
  if (data.items.length === 0) {
    return <p className="text-base text-muted-foreground">{t('noChild')}</p>;
  }
  return (
    <>
      <ul className="divide-y divide-hairline rounded-lg border border-hairline">
        {data.items.map((link) => (
          <li
            key={link.id}
            className="flex min-h-11 items-center justify-between gap-3 py-1 pe-1 ps-4 text-sm"
          >
            <span>
              <span className="font-medium text-foreground">{nameOf(link)}</span>{' '}
              <span className="text-muted-foreground">
                {list(
                  [
                    link.student?.classroom ?? '',
                    tStudents(`relations.${link.relationType}`),
                  ].filter(Boolean),
                )}
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-negative hover:bg-negative-soft"
              aria-label={tCommon('labelled', {
                label: tStudents('unlink'),
                value: nameOf(link),
              })}
              onClick={() => setLeaving(link)}
            >
              {tStudents('unlink')}
            </Button>
          </li>
        ))}
      </ul>
      {leaving && (
        <ConfirmAction
          title={tStudents('unlinkQuestion', { name: nameOf(leaving) })}
          description={t('unlinkText', { parent: `${parent.firstName} ${parent.lastName}` })}
          confirmLabel={tStudents('unlink')}
          destructive
          action={(token) => deleteParentRelation(token, leaving.id)}
          refresh={LINK_DATA}
          done={t('unlinked', { name: nameOf(leaving) })}
          onClose={() => setLeaving(null)}
        />
      )}
    </>
  );
}

const nameOf = ({ student }: ParentRelation) => `${student?.firstName} ${student?.lastName}`;

interface LinkChildProps {
  parentUserId: string;
  /** Owned by the window, which stays open until it is answered. */
  link: ReturnType<typeof useLinkChild>;
}

function LinkChild({ parentUserId, link }: LinkChildProps) {
  const t = useTranslations('parents');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const [studentId, setStudentId] = useState('');
  const [relationType, setRelationType] = useState<RelationType>('MOTHER');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!studentId) return;
    link.mutate({ parentUserId, studentId, relationType }, { onSuccess: () => setStudentId('') });
  }

  return (
    <form onSubmit={submit} className="space-y-4 border-t border-hairline pt-4">
      <FormField label={t('childToLink')}>
        <StudentPicker value={studentId} onChange={setStudentId} />
      </FormField>
      <FormField label={t('relationToChild')}>
        <Select
          value={relationType}
          onChange={(event) => setRelationType(event.target.value as RelationType)}
        >
          <RelationOptions />
        </Select>
      </FormField>
      {link.error && (
        <p role="alert" className="text-sm text-negative">
          {errorText(link.error)}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={!studentId} loading={link.isPending}>
        {t('linkChild')}
      </Button>
    </form>
  );
}

function useLinkChild() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (link: Parameters<typeof createParentRelation>[1]) =>
      createParentRelation(requireToken(accessToken), link),
    onSuccess: () =>
      LINK_DATA.forEach((kind) => void queryClient.invalidateQueries({ queryKey: [kind] })),
  });
}
