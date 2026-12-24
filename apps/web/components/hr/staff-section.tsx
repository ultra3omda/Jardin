'use client';

import { useState } from 'react';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { openFirst } from '@/components/accounts/open-first';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { listStaffAccounts, updateStaff, type StaffUser } from '@/lib/api/staff';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { STAFF_KINDS, StaffDialogs, type StaffQuestion } from './staff-dialogs';
import { StaffTable } from './staff-table';
import { STAFF_ACCOUNTS_KEY } from './use-employees';

const COLUMNS = ['Nom', 'E-mail', 'Statut', 'Actions'];

/** The accounts of the staff who do not teach; those of the teachers have their own page. */
export function StaffSection() {
  const { data, isLoading, isError, refetch } = useResource(STAFF_ACCOUNTS_KEY, listStaffAccounts);
  const [question, setQuestion] = useState<StaffQuestion | null>(null);
  const teachers = useSchoolTerms().teachers.toLowerCase();
  const staff = openFirst(data?.items ?? []);
  const add = { label: 'Ajouter un employé', onClick: () => setQuestion({ kind: 'create' }) };

  return (
    <>
      <ResourceListPage
        title="Personnel"
        description={`Les employés de l’établissement, hors ${teachers}.`}
        action={<Button onClick={add.onClick}>{add.label}</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={staff.length === 0}
        onRetry={refetch}
        errorMessage="Impossible de charger le personnel."
        emptyTitle="Aucun employé"
        emptyDescription="Ajoutez les membres du personnel administratif et de service."
        emptyAction={add}
        skeletonCols={COLUMNS.length}
      >
        <StaffTable label="Personnel" columns={COLUMNS}>
          {staff.map((person) => (
            <PersonRow key={person.id} person={person} onAsk={setQuestion} />
          ))}
        </StaffTable>
      </ResourceListPage>
      {question && <StaffDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}

const ACTIONS = [
  { kind: 'edit', label: 'Modifier' },
  { kind: 'close', label: 'Désactiver' },
] as const;

interface RowProps {
  person: StaffUser;
  onAsk: (question: StaffQuestion) => void;
}

function PersonRow({ person, onAsk }: RowProps) {
  const name = `${person.firstName} ${person.lastName}`;
  const isClosed = person.deletedAt !== null;
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">{name}</td>
      <td className="px-4 py-3 text-muted-foreground">{person.email}</td>
      <td className="px-4 py-3">{isClosed ? <ClosedAccountBadge /> : 'Actif'}</td>
      <td className="px-4 py-3">
        {isClosed ? (
          <ReopenButton
            name={name}
            reopen={(token) => updateStaff(token, person.id, { isActive: true })}
            refresh={STAFF_KINDS}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {ACTIONS.map(({ kind, label }) => (
              <Button
                key={kind}
                type="button"
                variant="outline"
                size="sm"
                aria-label={`${label} ${name}`}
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
