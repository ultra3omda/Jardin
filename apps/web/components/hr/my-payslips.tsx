'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchableList } from '@/components/crud/searchable-list';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { HR_KEY, listPayslips, type Payslip } from '@/lib/api/hr';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { useDownloadPayslip } from './download-payslip';
import { nameOf, PAYSLIP_STATUSES, PAYSLIP_TONES } from './labels';
import { PayslipFrame } from './payslip-frame';
import { PayslipSheet } from './payslip-sheet';
import { useMonths } from './payslip-text';
import { StaffTable } from './staff-table';
import { StatusPill } from './status-pill';

/** An employee reads their payslips. The API never shows them a draft, nor somebody else's. */
export function MyPayslips() {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const list = usePagedList([...HR_KEY, 'payslips', 'mine'], listPayslips);
  const [openId, setOpenId] = useState<string | null>(null);
  const columns = [t('payslips.month'), t('payslips.net'), tFields('status'), tCommon('actions')];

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

function MyPayslipRow({ payslip, onOpen }: { payslip: Payslip; onOpen: (id: string) => void }) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const { monthText, monthTitle } = useMonths();
  const { id, period, netSalary, currency, status } = payslip;
  const open = t('payslips.open');
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">{monthTitle(period)}</td>
      <td className="whitespace-nowrap px-4 py-3">{money(netSalary, currency)}</td>
      <td className="px-4 py-3">
        <StatusPill label={nameOf(PAYSLIP_STATUSES, status, t)} tone={PAYSLIP_TONES[status]} />
      </td>
      <td className="px-4 py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={tCommon('labelled', { label: open, value: monthText(period) })}
          onClick={() => onOpen(id)}
        >
          {open}
        </Button>
      </td>
    </tr>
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
