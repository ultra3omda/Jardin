import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fab } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { usePayslips, type Payslip } from '@/lib/api/hr';
import { asTitle, listOf } from '@/lib/i18n/punctuation';
import { EntryCard } from './entry-card';
import { PAYSLIP_COLORS, PAYSLIP_STATUSES, lookOf } from './labels';
import { PayslipWindow } from './payslip-window';
import { labelledAmount, monthText, whoseEntry } from './texts';

/** The payslips of all the staff, for the direction. */
export function PayslipsTab() {
  const { t } = useTranslation();
  const list = usePayslips();
  /** The one that is read, or a new one without `id`. */
  const [opened, setOpened] = useState<{ id?: string } | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('hr.payslips.count', { count })}
        searchLabel={t('hr.searchEmployee')}
        empty={{
          icon: 'cash-outline',
          title: t('hr.payslips.none'),
          description: t('hr.payslips.noneText'),
        }}
        loadError={t('hr.payslips.notLoaded')}
        renderItem={(payslip) => (
          <PayslipCard payslip={payslip} onOpen={() => setOpened({ id: payslip.id })} />
        )}
      />
      <Fab label={t('hr.payslips.generateOne')} extended onPress={() => setOpened({})} />
      {opened ? <PayslipWindow {...opened} onClose={() => setOpened(null)} /> : null}
    </View>
  );
}

function PayslipCard({ payslip, onOpen }: { payslip: Payslip; onOpen: () => void }) {
  const { t } = useTranslation();
  const { employeeName, period, status, currency, grossSalary, netSalary } = payslip;
  const month = monthText(period);
  return (
    <EntryCard
      title={whoseEntry(payslip)}
      status={lookOf(PAYSLIP_STATUSES, PAYSLIP_COLORS, status)}
      lines={[
        asTitle(month),
        labelledAmount(t('hr.payslips.gross'), grossSalary, currency),
        labelledAmount(t('hr.payslips.net'), netSalary, currency),
      ]}
      name={listOf([employeeName, month])}
      actions={[{ label: t('hr.payslips.open'), onPress: onOpen }]}
    />
  );
}
