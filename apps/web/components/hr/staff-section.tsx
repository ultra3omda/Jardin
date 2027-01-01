'use client';

import { Pencil, UserX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { openFirst } from '@/components/accounts/open-first';
import { PersonCell } from '@/components/accounts/person-cell';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Td, Tr, WIDE_ONLY } from '@/components/ui/data-table';
import { RowMenu } from '@/components/ui/row-menu';
import { StatusChip } from '@/components/ui/status-chip';
import { listStaffAccounts, updateStaff, type StaffUser } from '@/lib/api/staff';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { STAFF_KINDS, StaffDialogs, type StaffQuestion } from './staff-dialogs';
import { StaffTable, type StaffColumn } from './staff-table';
import { STAFF_ACCOUNTS_KEY } from './use-employees';

/** The accounts of the staff who do not teach; those of the teachers have their own page. */
export function StaffSection() {
  const t = useSchoolTexts('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const { data, isLoading, isError, refetch } = useResource(STAFF_ACCOUNTS_KEY, listStaffAccounts);
  const [question, setQuestion] = useState<StaffQuestion | null>(null);
  const staff = openFirst(data?.items ?? []);
  const columns: StaffColumn[] = [
    tFields('name'),
    { name: tFields('email'), className: WIDE_ONLY },
    tFields('status'),
    { name: tCommon('actions'), isActions: true },
  ];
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
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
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
  const t = useTranslations('hr.staff');
  const tAccounts = useTranslations('accounts');
  const tCommon = useTranslations('common');
  const emailText = useEmailText();
  const name = `${person.firstName} ${person.lastName}`;
  const isClosed = person.deletedAt !== null;
  return (
    <Tr>
      <PersonCell
        person={person}
        isClosed={isClosed}
        detail={<bdi dir="ltr">{emailText(person.email)}</bdi>}
      />
      <Td className={cn(WIDE_ONLY, 'text-muted-foreground')}>
        <bdi dir="ltr">{emailText(person.email)}</bdi>
      </Td>
      <Td>
        <AccountState person={person} />
      </Td>
      <Td className="py-1.5 text-end">
        {isClosed ? (
          <ReopenButton
            name={name}
            reopen={(token) => updateStaff(token, person.id, { isActive: true })}
            refresh={STAFF_KINDS}
            done={person.hasAccess ? undefined : t('back', { name })}
          />
        ) : (
          <RowMenu
            name={name}
            actions={[
              {
                label: tCommon('edit'),
                icon: Pencil,
                onSelect: () => onAsk({ kind: 'edit', person }),
              },
              {
                label: tAccounts('close'),
                icon: UserX,
                onSelect: () => onAsk({ kind: 'close', person }),
                isDestructive: true,
              },
            ]}
          />
        )}
      </Td>
    </Tr>
  );
}

/** Open, closed, or never given: said with a shape and a word, as every state is. */
function AccountState({ person: { deletedAt, hasAccess } }: { person: StaffUser }) {
  const t = useTranslations('accounts');
  if (deletedAt !== null) return <StatusChip role="neutral">{t('closed')}</StatusChip>;
  if (!hasAccess) return <StatusChip role="neutral">{t('noAccess')}</StatusChip>;
  return <StatusChip role="positive">{t('active')}</StatusChip>;
}
