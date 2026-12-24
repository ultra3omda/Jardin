'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { HR_KEY, listPayslips, type Payslip } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { EmployeeName } from './employee-name';
import { GeneratePayslip } from './generate-payslip';
import { nameOf, PAYSLIP_STATUSES, PAYSLIP_TONES } from './labels';
import { useMonths } from './payslip-text';
import { PayslipWindow } from './payslip-window';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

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
        emptyAction={generate}
        skeletonCols={columns.length}
      >
        <StaffTable label={t('payslips.title')} columns={columns}>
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

function useColumns(): string[] {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  return [
    t('employee'),
    t('payslips.month'),
    t('payslips.gross'),
    t('payslips.net'),
    tFields('status'),
    tCommon('actions'),
  ];
}

function PayslipRow({ payslip, onOpen }: { payslip: Payslip; onOpen: (id: string) => void }) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { list, money } = useFormats();
  const { monthText, monthTitle } = useMonths();
  const { id, period, grossSalary, netSalary, currency, status, employeeName } = payslip;
  const open = t('payslips.open');
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">
        <EmployeeName of={payslip} />
      </td>
      <td className="px-4 py-3 text-muted-foreground">{monthTitle(period)}</td>
      <td className="whitespace-nowrap px-4 py-3">{money(grossSalary, currency)}</td>
      <td className="whitespace-nowrap px-4 py-3 font-semibold">{money(netSalary, currency)}</td>
      <td className="px-4 py-3">
        <StatusPill label={nameOf(PAYSLIP_STATUSES, status, t)} tone={PAYSLIP_TONES[status]} />
      </td>
      <td className="px-4 py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={tCommon('labelled', {
            label: open,
            value: list([employeeName, monthText(period)]),
          })}
          onClick={() => onOpen(id)}
        >
          {open}
        </Button>
      </td>
    </tr>
  );
}
