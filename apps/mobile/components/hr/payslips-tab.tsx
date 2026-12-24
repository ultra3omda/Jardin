import { useState } from 'react';
import { View } from 'react-native';

import { Fab } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { usePayslips, type Payslip } from '@/lib/api/hr';
import { countOf } from '@/lib/dashboard/figures';
import { formatAmount } from '@/lib/school/money';
import { EntryCard } from './entry-card';
import { PAYSLIP_STATUSES } from './labels';
import { PayslipWindow } from './payslip-window';
import { capitalized, monthText, whoseEntry } from './texts';

/** The payslips of all the staff, for the direction. */
export function PayslipsTab() {
  const list = usePayslips();
  /** The one that is read, or a new one without `id`. */
  const [opened, setOpened] = useState<{ id?: string } | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => countOf(count, 'fiche de paie', 'fiches de paie')}
        searchLabel="Rechercher un employé"
        empty={{
          icon: 'cash-outline',
          title: 'Aucune fiche de paie',
          description: "Générez la première à partir du contrat d'un employé.",
        }}
        loadError="Impossible de charger les fiches de paie."
        renderItem={(payslip) => (
          <PayslipCard payslip={payslip} onOpen={() => setOpened({ id: payslip.id })} />
        )}
      />
      <Fab label="Générer une fiche de paie" extended onPress={() => setOpened({})} />
      {opened ? <PayslipWindow {...opened} onClose={() => setOpened(null)} /> : null}
    </View>
  );
}

function PayslipCard({ payslip, onOpen }: { payslip: Payslip; onOpen: () => void }) {
  const { employeeName, period, status, currency, grossSalary, netSalary } = payslip;
  const month = monthText(period);
  return (
    <EntryCard
      title={whoseEntry(payslip)}
      status={PAYSLIP_STATUSES[status]}
      lines={[
        capitalized(month),
        `Brut : ${formatAmount(Number(grossSalary), currency)}`,
        `Net à payer : ${formatAmount(Number(netSalary), currency)}`,
      ]}
      name={`${employeeName}, ${month}`}
      actions={[{ label: 'Ouvrir', onPress: onOpen }]}
    />
  );
}
