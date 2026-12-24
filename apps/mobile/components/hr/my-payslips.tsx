import { useState } from 'react';
import { Text, View } from 'react-native';

import { FormSheet, colors } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { usePayslips } from '@/lib/api/hr';
import { countOf } from '@/lib/dashboard/figures';
import { formatAmount } from '@/lib/school/money';
import { EntryCard } from './entry-card';
import { PAYSLIP_STATUSES } from './labels';
import { PayslipDetails } from './payslip-details';
import { DownloadPayslip, PayslipFrame } from './payslip-frame';
import { capitalized, monthText } from './texts';

/** An employee reads their payslips. The API never shows them a draft, nor somebody else's. */
export function MyPayslips() {
  const list = usePayslips();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => countOf(count, 'fiche de paie', 'fiches de paie')}
        empty={{
          icon: 'cash-outline',
          title: 'Aucune fiche de paie',
          description: "La direction n'en a pas encore émis pour vous.",
        }}
        loadError="Impossible de charger vos fiches de paie."
        renderItem={({ id, period, status, netSalary, currency }) => (
          <EntryCard
            title={capitalized(monthText(period))}
            status={PAYSLIP_STATUSES[status]}
            lines={[`Net à payer : ${formatAmount(Number(netSalary), currency)}`]}
            name={monthText(period)}
            actions={[{ label: 'Ouvrir', onPress: () => setOpenId(id) }]}
          />
        )}
      >
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
          Chaque fiche apparaît ici dès que la direction l&apos;a émise.
        </Text>
      </SearchableList>
      {openId ? (
        <FormSheet visible title="Fiche de paie" onClose={() => setOpenId(null)}>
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
