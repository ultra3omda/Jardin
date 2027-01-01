'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { Td, Tr } from '@/components/ui/data-table';
import { HR_KEY, listPayslips, type Payslip } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { EmployeeName } from './employee-name';
import { GeneratePayslip } from './generate-payslip';
import { useMonths } from './payslip-text';
import { PayslipWindow } from './payslip-window';
import { PaySimulator } from './simulation/pay-simulator';
import { StaffTable, type StaffColumn } from './staff-table';
import { PayslipChip } from './status-chips';

/** The payslips of all the staff, made by the direction. */
export function PayrollSection() {
  const t = useTranslations('hr');
  const columns = useColumns();
  const list = usePagedList([...HR_KEY, 'payslips', 'list'], listPayslips);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isGenerating, setGenerating] = useState(false);
  const generate = { label: t('payslips.generateOne'), onClick: () => setGenerating(true) };

  return (
    <>
      <SearchableList
        title={t('payslips.title')}
        description={t('payslips.intro')}
        action={<Button onClick={generate.onClick}>{generate.label}</Button>}
        list={list}
        counted={(count) => t('payslips.count', { count })}
        searchLabel={t('searchEmployee')}
        errorMessage={t('payslips.notLoaded')}
        emptyTitle={t('payslips.none')}
        emptyDescription={t('payslips.noneText')}
        // The head holds the button that fills the list and nothing that must stay.
        hidesActionWhenEmpty
        emptyAction={generate}
        skeletonCols={columns.length}
      >
        <StaffTable label={t('payslips.title')} columns={columns}>
          {list.items.map((payslip) => (
            <PayslipRow key={payslip.id} payslip={payslip} onOpen={setOpenId} />
          ))}
        </StaffTable>
      </SearchableList>
      <PaySimulator />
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

function useColumns(): StaffColumn[] {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  return [
    t('employee'),
    t('payslips.month'),
    { name: t('payslips.gross'), isNumber: true },
    { name: t('payslips.net'), isNumber: true },
    tFields('status'),
  ];
}

/**
 * The whole row opens the payslip: by a click, or by Enter once the Tab key has reached it. Its
 * name says so to a screen reader, with whose payslip it is and of which month.
 */
function PayslipRow({ payslip, onOpen }: { payslip: Payslip; onOpen: (id: string) => void }) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { list, money } = useFormats();
  const { monthText, monthTitle } = useMonths();
  const { id, period, grossSalary, netSalary, currency, status, employeeName } = payslip;
  const opens = tCommon('labelled', {
    label: t('payslips.open'),
    value: list([employeeName, monthText(period)]),
  });
  return (
    <Tr aria-label={opens} onOpen={() => onOpen(id)}>
      <Td className="whitespace-nowrap font-medium text-foreground">
        <EmployeeName of={payslip} />
      </Td>
      <Td className="text-muted-foreground">{monthTitle(period)}</Td>
      <Td isNumber>{money(grossSalary, currency)}</Td>
      <Td isNumber className="font-semibold text-foreground">
        {money(netSalary, currency)}
      </Td>
      <Td>
        <PayslipChip status={status} />
      </Td>
    </Tr>
  );
}
