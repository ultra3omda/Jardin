'use client';

import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { HR_KEY, listPayslips, type Payslip } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { formatMoney } from '@/lib/ui/format-money';
import { ofPerson } from '@/lib/ui/of-person';
import { countOf } from '@/lib/ui/count-of';

import { EmployeeName } from './employee-name';
import { GeneratePayslip } from './generate-payslip';
import { PAYSLIP_STATUSES } from './labels';
import { monthText, monthTitle } from './payslip-text';
import { PayslipWindow } from './payslip-window';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

const COLUMNS = ['Employé', 'Mois', 'Brut', 'Net à payer', 'Statut', 'Actions'];

/** The payslips of all the staff, made by the direction. */
export function PayrollSection() {
  const list = usePagedList([...HR_KEY, 'payslips', 'list'], listPayslips);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isGenerating, setGenerating] = useState(false);
  const generate = { label: 'Générer une fiche de paie', onClick: () => setGenerating(true) };

  return (
    <>
      <SearchableList
        title="Fiches de paie"
        description="Établies mois par mois à partir du contrat de chaque employé."
        action={<Button onClick={generate.onClick}>{generate.label}</Button>}
        list={list}
        counted={(count) => countOf(count, 'fiche de paie', 'fiches de paie')}
        searchLabel="Rechercher un employé"
        errorMessage="Impossible de charger les fiches de paie."
        emptyTitle="Aucune fiche de paie"
        emptyDescription="Générez la première à partir du contrat d’un employé."
        emptyAction={generate}
        skeletonCols={COLUMNS.length}
      >
        <StaffTable label="Fiches de paie" columns={COLUMNS}>
          {list.items.map((payslip) => (
            <PayslipRow key={payslip.id} payslip={payslip} onOpen={setOpenId} />
          ))}
        </StaffTable>
      </SearchableList>
      {isGenerating && (
        <GeneratePayslip
          onMade={(id) => {
            setGenerating(false);
            setOpenId(id);
          }}
          onClose={() => setGenerating(false)}
        />
      )}
      {openId && <PayslipWindow id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

function PayslipRow({ payslip, onOpen }: { payslip: Payslip; onOpen: (id: string) => void }) {
  const { id, period, grossSalary, netSalary, currency, status, employeeName } = payslip;
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        <EmployeeName of={payslip} />
      </td>
      <td className="px-4 py-3 text-muted-foreground">{monthTitle(period)}</td>
      <td className="whitespace-nowrap px-4 py-3">{formatMoney(grossSalary, currency)}</td>
      <td className="whitespace-nowrap px-4 py-3 font-semibold">
        {formatMoney(netSalary, currency)}
      </td>
      <td className="px-4 py-3">
        <StatusPill {...PAYSLIP_STATUSES[status]} />
      </td>
      <td className="px-4 py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Ouvrir la fiche ${ofPerson(employeeName)}, ${monthText(period)}`}
          onClick={() => onOpen(id)}
        >
          Ouvrir
        </Button>
      </td>
    </tr>
  );
}
