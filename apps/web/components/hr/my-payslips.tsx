'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Td, Tr } from '@/components/ui/data-table';
import { ModalActions } from '@/components/ui/modal';
import { HR_KEY, listPayslips, type Payslip } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { useDownloadPayslip } from './download-payslip';
import { PayslipFrame } from './payslip-frame';
import { PayslipSheet } from './payslip-sheet';
import { useMonths } from './payslip-text';
import { StaffTable, type StaffColumn } from './staff-table';
import { PayslipChip } from './status-chips';

/** An employee reads their payslips. The API never shows them a draft, nor somebody else's. */
export function MyPayslips() {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const list = usePagedList([...HR_KEY, 'payslips', 'mine'], listPayslips);
  const [openId, setOpenId] = useState<string | null>(null);
  const columns: StaffColumn[] = [
    t('payslips.month'),
    { name: t('payslips.net'), isNumber: true },
    tFields('status'),
  ];

  return (
    <>
      <SearchableList
        title={t('own.payslips.title')}
        description={t('own.payslips.intro')}
        list={list}
        counted={(count) => t('payslips.count', { count })}
        errorMessage={t('own.payslips.notLoaded')}
        emptyTitle={t('payslips.none')}
        emptyDescription={t('own.payslips.noneText')}
        skeletonCols={columns.length}
      >
        <StaffTable label={t('own.payslips.title')} columns={columns}>
          {list.items.map((payslip) => (
            <MyPayslipRow key={payslip.id} payslip={payslip} onOpen={setOpenId} />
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

/**
 * The whole row opens the payslip: by a click, or by Enter once the Tab key has reached it. Its
 * name says so to a screen reader, with the month of the payslip.
 */
function MyPayslipRow({ payslip, onOpen }: { payslip: Payslip; onOpen: (id: string) => void }) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const { monthText, monthTitle } = useMonths();
  const { id, period, netSalary, currency, status } = payslip;
  const opens = tCommon('labelled', { label: t('payslips.open'), value: monthText(period) });
  return (
    <Tr aria-label={opens} onOpen={() => onOpen(id)}>
      <Td className="whitespace-nowrap font-medium text-foreground">{monthTitle(period)}</Td>
      <Td isNumber>{money(netSalary, currency)}</Td>
      <Td>
        <PayslipChip status={status} />
      </Td>
    </Tr>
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
