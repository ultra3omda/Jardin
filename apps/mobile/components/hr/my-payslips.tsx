import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FormSheet, colors } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { usePayslips } from '@/lib/api/hr';
import { asTitle } from '@/lib/i18n/punctuation';
import { EntryCard } from './entry-card';
import { PAYSLIP_COLORS, PAYSLIP_STATUSES, lookOf } from './labels';
import { PayslipDetails } from './payslip-details';
import { DownloadPayslip, PayslipFrame } from './payslip-frame';
import { labelledAmount, monthText } from './texts';

/** An employee reads their payslips. The API never shows them a draft, nor somebody else's. */
export function MyPayslips() {
  const { t } = useTranslation();
  const list = usePayslips();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('hr.payslips.count', { count })}
        empty={{
          icon: 'cash-outline',
          title: t('hr.payslips.none'),
          description: t('hr.own.payslips.noneText'),
        }}
        loadError={t('hr.own.payslips.notLoaded')}
        renderItem={({ id, period, status, netSalary, currency }) => (
          <EntryCard
            title={asTitle(monthText(period))}
            status={lookOf(PAYSLIP_STATUSES, PAYSLIP_COLORS, status)}
            lines={[labelledAmount(t('hr.payslips.net'), netSalary, currency)]}
            name={monthText(period)}
            actions={[{ label: t('hr.payslips.open'), onPress: () => setOpenId(id) }]}
          />
        )}
      >
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
          {t('hr.own.payslips.intro')}
        </Text>
      </SearchableList>
      {openId ? (
        <FormSheet visible title={t('hr.payslips.one')} onClose={() => setOpenId(null)}>
          <PayslipFrame id={openId}>
            {(payslip) => (
              <View style={{ gap: 16 }}>
                <PayslipDetails payslip={payslip} />
                <DownloadPayslip payslip={payslip} />
              </View>
            )}
          </PayslipFrame>
        </FormSheet>
      ) : null}
    </View>
  );
}
