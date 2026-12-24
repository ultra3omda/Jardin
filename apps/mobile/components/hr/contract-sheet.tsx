import { isoDateIn } from '@ecole-saas/shared';
import { FormField, FormSheet, Picker } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import type { ContractType, EmploymentContract } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { EmployeePicker } from './employee-picker';
import { wholeNumber } from './form-checks';
import { CONTRACT_TYPE_LABELS, optionsOf } from './labels';
import { standingOf, whoseEntry } from './texts';
import { useContractForm } from './use-contract-form';
import { employeeOption, useEmployees } from './use-employees';

const DAY = {
  placeholder: 'AAAA-MM-JJ',
  autoCapitalize: 'none',
  keyboardType: 'numbers-and-punctuation',
} as const;

const MAX_NOTES = 2000;

const NO_END = "Laissez vide si le contrat n'a pas de fin.";
const RUN_AGAIN =
  "Ce contrat est terminé. Il reprend si vous mettez une fin à venir, ou si vous l'effacez.";

interface ContractSheetProps {
  /** The contract to correct; `null` to write a new one. */
  contract: EmploymentContract | null;
  onClose: () => void;
}

export function ContractSheet({ contract, onClose }: ContractSheetProps) {
  const { texts, problems, saving, change, save } = useContractForm(contract, onClose);
  const today = isoDateIn(useSchoolTimeZone());
  return (
    <FormSheet
      visible
      title={contract ? 'Modifier le contrat' : 'Nouveau contrat'}
      onClose={onClose}
      footer={
        <SheetFooter
          submitLabel={contract ? 'Enregistrer' : 'Créer le contrat'}
          onSubmit={save}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      {contract ? (
        // Whose contract it is does not change: a new one is written for somebody else.
        <FormField label="Employé" value={whoseEntry(contract)} editable={false} />
      ) : (
        <NewEmployee
          value={texts.userId}
          onChange={(userId) => change({ userId })}
          error={problems.userId}
        />
      )}
      <Picker
        label="Type de contrat"
        required
        value={texts.type}
        onChange={(type) => change({ type: type as ContractType })}
        options={optionsOf(CONTRACT_TYPE_LABELS)}
      />
      <FormField
        label="Salaire de base (TND)"
        required
        value={texts.baseSalary}
        onChangeText={(baseSalary) => change({ baseSalary })}
        error={problems.baseSalary}
        keyboardType="decimal-pad"
        placeholder="1450.500"
      />
      <FormField
        label="Début"
        required
        value={texts.startDate}
        onChangeText={(startDate) => change({ startDate })}
        error={problems.startDate}
        {...DAY}
      />
      <FormField
        label="Fin"
        value={texts.endDate}
        onChangeText={(endDate) => change({ endDate })}
        error={problems.endDate}
        hint={contract && standingOf(contract, today) === 'OVER' ? RUN_AGAIN : NO_END}
        {...DAY}
      />
      <FormField
        label="Heures par semaine"
        value={texts.weeklyHours}
        onChangeText={(text) => change({ weeklyHours: wholeNumber(text) })}
        error={problems.weeklyHours}
        keyboardType="number-pad"
        placeholder="Facultatif"
      />
      <FormField
        label="Notes"
        value={texts.notes}
        onChangeText={(notes) => change({ notes })}
        hint="Vues par la direction seulement."
        multiline
        maxLength={MAX_NOTES}
      />
    </FormSheet>
  );
}

function NewEmployee(choice: {
  value: string;
  onChange: (userId: string) => void;
  error?: string;
}) {
  const employees = useEmployees();
  return (
    <EmployeePicker
      employees={employees}
      options={employees.active.map(employeeOption)}
      {...choice}
    />
  );
}
