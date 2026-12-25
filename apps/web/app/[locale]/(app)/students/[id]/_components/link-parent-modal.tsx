'use client';

import { whose } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { useEmailText } from '@/components/accounts/use-email-text';
import { FormField } from '@/components/crud/form-page';
import { ComboPicker } from '@/components/pickers/combo-picker';
import { RelationOptions } from '@/components/students/relation-options';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  createParentRelation,
  type ParentRelation,
  type RelationType,
} from '@/lib/api/parent-relations';
import { listParents } from '@/lib/api/staff';
import type { StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { SELECT } from '../../components/student-fields';

interface Props {
  student: StudentFile;
  /** The parents already linked, who are not offered again. */
  links: ParentRelation[];
  onClose: () => void;
}

/** Links an account of the school to the pupil, which gives it access to the file. */
export function LinkParentModal({ student, links, onClose }: Props) {
  const t = useSchoolTexts('students');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const emailText = useEmailText();
  const accounts = useResource(['parents', 'options'], listParents);
  const [parentUserId, setParentUserId] = useState('');
  const [relationType, setRelationType] = useState<RelationType>('MOTHER');
  const [isPrimaryContact, setIsPrimaryContact] = useState(false);
  const [isMissing, setIsMissing] = useState(false);
  const link = useLinkParent(onClose);

  const linked = new Set(links.map((l) => l.parentUserId));
  const options = (accounts.data?.items ?? [])
    .filter((p) => !p.deletedAt && !linked.has(p.id))
    .map((p) => ({
      value: p.id,
      label: `${p.firstName} ${p.lastName}`,
      hint: emailText(p.email),
    }));

  function submit(event: FormEvent) {
    event.preventDefault();
    setIsMissing(!parentUserId);
    if (!parentUserId) return;
    link.mutate({ parentUserId, studentId: student.id, relationType, isPrimaryContact });
  }

  return (
    <Modal
      open
      title={t('linkParent')}
      description={t('linkText', whose(student.firstName))}
      onClose={onClose}
      isBusy={link.isPending}
    >
      <form onSubmit={submit} className="space-y-4">
        {accounts.isError ? (
          <ErrorRetry message={t('accountsNotLoaded')} onRetry={accounts.refetch} />
        ) : (
          <FormField
            label={t('parentAccount')}
            required
            error={isMissing ? tFields('errors.choose') : undefined}
          >
            <ComboPicker
              options={options}
              value={parentUserId}
              onChange={setParentUserId}
              placeholder={t('searchAccount')}
              emptyText={accounts.isLoading ? tCommon('loading') : t('noAccountToLink')}
            />
          </FormField>
        )}
        <FormField label={t('relationTo', { name: student.firstName })}>
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as RelationType)}
            className={SELECT}
          >
            <RelationOptions />
          </select>
        </FormField>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isPrimaryContact}
            onChange={(e) => setIsPrimaryContact(e.target.checked)}
          />
          {t('mainContact')}
        </label>
        {link.error && (
          <p className="text-sm text-destructive" role="alert">
            {errorText(link.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={link.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={link.isPending}>
            {link.isPending ? tCommon('saving') : t('linkThisParent')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function useLinkParent(onLinked: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (link: Parameters<typeof createParentRelation>[1]) =>
      createParentRelation(requireToken(accessToken), link),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parent-relations'] });
      onLinked();
    },
  });
}
