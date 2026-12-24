'use client';

import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { HR_KEY, listPayslips, type Payslip } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { formatMoney } from '@/lib/ui/format-money';
import { countOf } from '@/lib/ui/count-of';

import { useDownloadPayslip } from './download-payslip';
import { PAYSLIP_STATUSES } from './labels';
import { PayslipFrame } from './payslip-frame';
import { PayslipSheet } from './payslip-sheet';
import { monthText, monthTitle } from './payslip-text';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

const COLUMNS = ['Mois', 'Net à payer', 'Statut', 'Actions'];

/** An employee reads their payslips. The API never shows them a draft, nor somebody else's. */
export function MyPayslips() {
  const list = usePagedList([...HR_KEY, 'payslips', 'mine'], listPayslips);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <>
      <SearchableList
        title="Mes fiches de paie"
        description="Chaque fiche apparaît ici dès que la direction l’a émise."
        list={list}
        counted={(count) => countOf(count, 'fiche de paie', 'fiches de paie')}
        errorMessage="Impossible de charger vos fiches de paie."
        emptyTitle="Aucune fiche de paie"
        emptyDescription="La direction n’en a pas encore émis pour vous."
        skeletonCols={COLUMNS.length}
      >
        <StaffTable label="Mes fiches de paie" columns={COLUMNS}>
          {list.items.map(({ id, period, netSalary, currency, status }) => (
            <tr key={id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 font-medium">{monthTitle(period)}</td>
              <td className="whitespace-nowrap px-4 py-3">{formatMoney(netSalary, currency)}</td>
              <td className="px-4 py-3">
                <StatusPill {...PAYSLIP_STATUSES[status]} />
              </td>
              <td className="px-4 py-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Ouvrir la fiche de ${monthText(period)}`}
                  onClick={() => setOpenId(id)}
                >
                  Ouvrir
                </Button>
              </td>
            </tr>
          ))}
        </StaffTable>
      </SearchableList>
      {openId && (
        <PayslipFrame id={openId} onClose={() => setOpenId(null)}>
          {(payslip) => <MyPayslip payslip={payslip} />}
        </PayslipFrame>
      )}
    </>
  );
}

function MyPayslip({ payslip }: { payslip: Payslip }) {
  const download = useDownloadPayslip(payslip);
  return (
    <div className="space-y-4">
      <PayslipSheet payslip={payslip} />
      {download.failure}
      <ModalActions>{download.button}</ModalActions>
    </div>
  );
}
