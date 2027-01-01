import type { ContractEndReason, FixedTermReason } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { Picker } from '@klasso/ui-mobile';
import { DayField } from './day-field';
import { END_REASONS, FIXED_TERM_REASONS, namesOf, optionsOf } from './labels';
import type { ContractForm } from './use-contract-form';

type Fields = Pick<ContractForm, 'texts' | 'problems' | 'needs' | 'change'>;

/** What the law allows a contract: a reason for its term, or else a trial period. */
export function LegalFields({ texts, problems, needs, change }: Fields) {
  const { t } = useTranslation();
  if (needs.isFixedTerm) {
    return (
      <Picker
        label={t('hr.contracts.fixedTermReason')}
        required={needs.reason}
        value={texts.fixedTermReason}
        onChange={(reason) => change({ fixedTermReason: reason as FixedTermReason })}
        options={optionsOf(namesOf(FIXED_TERM_REASONS))}
        placeholder={t('hr.contracts.chooseReason')}
        error={problems.fixedTermReason}
        hint={t('hr.contracts.fixedTermHint')}
      />
    );
  }
  return (
    <>
      <DayField
        label={t('hr.contracts.trialEnd')}
        value={texts.trialEndDate}
        onChangeText={(trialEndDate) => change({ trialEndDate })}
        error={problems.trialEndDate}
        hint={t('hr.contracts.trialHint')}
      />
      {texts.trialEndDate ? (
        <DayField
          label={t('hr.contracts.trialRenewed')}
          value={texts.trialRenewedUntil}
          onChangeText={(trialRenewedUntil) => change({ trialRenewedUntil })}
          error={problems.trialRenewedUntil}
          hint={t('hr.contracts.trialRenewedHint')}
        />
      ) : null}
    </>
  );
}

/** How it ended, to correct it or to take it back. */
export function EndFields({ texts, problems, change }: Omit<Fields, 'needs'>) {
  const { t } = useTranslation();
  return (
    <>
      <DayField
        label={t('hr.contracts.endedOn')}
        value={texts.endedOn}
        onChangeText={(endedOn) => change({ endedOn })}
        error={problems.endedOn}
        hint={t('hr.contracts.endedOnHint')}
      />
      <Picker
        label={t('hr.contracts.endReason')}
        value={texts.endReason}
        onChange={(reason) => change({ endReason: reason as ContractEndReason })}
        options={optionsOf(namesOf(END_REASONS))}
        placeholder={t('hr.contracts.chooseReason')}
      />
    </>
  );
}
