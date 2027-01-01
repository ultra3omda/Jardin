'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { Notice } from '@/components/ui/notice';
import type { PaySimulation } from '@/lib/api/pay-simulation';
import { useFormats } from '@/lib/i18n/use-formats';

import { useMonths } from '../payslip-text';
import { EmployerTable, PayTable } from './simulation-tables';

interface Props {
  result: PaySimulation;
  /** Back to what was typed. */
  onChange: () => void;
  onClose: () => void;
}

export function SimulationResult({ result, onChange, onClose }: Props) {
  const t = useTranslations('paySimulation');
  const tCommon = useTranslations('common');
  const { day } = useFormats();
  const { monthTitle } = useMonths();
  const title = useRef<HTMLHeadingElement>(null);
  // The button that asked for it is gone: a screen reader goes on from here.
  useEffect(() => title.current?.focus(), []);
  const { period, paymentDay, rulesVersion } = result;

  return (
    <div className="space-y-4">
      <h3 ref={title} tabIndex={-1} className="font-semibold text-foreground focus:outline-none">
        {monthTitle(period)}
      </h3>
      <Notice role="caution" title={t('estimate')} announce={false}>
        {t('notValidated')}
      </Notice>
      <Remarks result={result} />
      <PayTable result={result} />
      <EmployerTable result={result} />
      <p className="text-sm text-muted-foreground">
        {t('howItWasDone', { day: day(paymentDay), version: rulesVersion })}
      </p>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onChange}>
          {t('change')}
        </Button>
        <Button type="button" onClick={onClose}>
          {tCommon('close')}
        </Button>
      </ModalActions>
    </div>
  );
}

function Remarks({ result: { warnings, missing } }: Pick<Props, 'result'>) {
  const t = useTranslations('paySimulation');
  const tNeeds = useTranslations('legalFiles.employer.needs');
  const { list } = useFormats();
  return (
    <>
      {warnings.includes('UNDER_MINIMUM_WAGE') && (
        <Notice role="caution" announce={false}>
          {t('underMinimumWage')}
        </Notice>
      )}
      {missing.length > 0 && (
        <Notice announce={false}>
          {t('missing', { what: list(missing.map((need) => tNeeds(need))) })}
        </Notice>
      )}
    </>
  );
}
