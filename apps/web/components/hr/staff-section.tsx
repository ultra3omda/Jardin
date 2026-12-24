'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { openFirst } from '@/components/accounts/open-first';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { listStaffAccounts, updateStaff, type StaffUser } from '@/lib/api/staff';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { STAFF_KINDS, StaffDialogs, type StaffQuestion } from './staff-dialogs';
import { StaffTable } from './staff-table';
import { STAFF_ACCOUNTS_KEY } from './use-employees';

/** The accounts of the staff who do not teach; those of the teachers have their own page. */
export function StaffSection() {
  const t = useSchoolTexts('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const { data, isLoading, isError, refetch } = useResource(STAFF_ACCOUNTS_KEY, listStaffAccounts);
  const [question, setQuestion] = useState<StaffQuestion | null>(null);
  const staff = openFirst(data?.items ?? []);
  const columns = [tFields('name'), tFields('email'), tFields('status'), tCommon('actions')];
  const add = { label: t('staff.add'), onClick: () => setQuestion({ kind: 'create' }) };

  return (
    <>
      <ResourceListPage
        title={t('staff.title')}
        description={t('staff.intro')}
        action={<Button onClick={add.onClick}>{add.label}</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={staff.length === 0}
        onRetry={refetch}
        errorMessage={t('staff.notLoaded')}
        emptyTitle={t('staff.none')}
        emptyDescription={t('staff.noneText')}
        emptyAction={add}
        skeletonCols={columns.length}
      >
        <StaffTable label={t('staff.title')} columns={columns}>
          {staff.map((person) => (
            <PersonRow key={person.id} person={person} onAsk={setQuestion} />
          ))}
        </StaffTable>
      </ResourceListPage>
      {question && <StaffDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}

interface RowProps {
  person: StaffUser;
  onAsk: (question: StaffQuestion) => void;
}

function PersonRow({ person, onAsk }: RowProps) {
  const tAccounts = useTranslations('accounts');
  const tCommon = useTranslations('common');
  const emailText = useEmailText();
  const name = `${person.firstName} ${person.lastName}`;
  const isClosed = person.deletedAt !== null;
  const actions = [
    { kind: 'edit', label: tCommon('edit') },
    { kind: 'close', label: tAccounts('close') },
  ] as const;
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">{name}</td>
      <td className="px-4 py-3 text-muted-foreground">
        <bdi dir="ltr">{emailText(person.email)}</bdi>
      </td>
      <td className="px-4 py-3">{isClosed ? <ClosedAccountBadge /> : tAccounts('active')}</td>
      <td className="px-4 py-3">
        {isClosed ? (
          <ReopenButton
            name={name}
            reopen={(token) => updateStaff(token, person.id, { isActive: true })}
            refresh={STAFF_KINDS}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {actions.map(({ kind, label }) => (
              <Button
                key={kind}
                type="button"
                variant="outline"
                size="sm"
                aria-label={tCommon('labelled', { label, value: name })}
                onClick={() => onAsk({ kind, person })}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </td>
    </tr>
  );
}
