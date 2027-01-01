import { isMonthToSimulate, MOST_CHILDREN } from '@ecole-saas/shared';
import { z } from 'zod';

import type { PayToSimulate } from '@/lib/api/pay-simulation';
import type { TextsOf } from '@/lib/i18n/texts-of';

import { amount, PERIOD, type Problems } from './hr.schemas';

type SimulationProblems = TextsOf<'paySimulation.problems'>;

const children = z.number().int().min(0).max(MOST_CHILDREN);

export const paySimulationSchema = (t: Problems, tOwn: SimulationProblems, today: string) =>
  z.object({
    period: z
      .string()
      .regex(PERIOD, t('month'))
      .refine((period) => isMonthToSimulate(period, today), tOwn('month')),
    isPaidNextMonth: z.enum(['yes', 'no']),
    monthlySalary: amount(t),
    allowances: amount(t).nullable(),
    exceptionalPay: amount(t).nullable(),
    exemptPay: amount(t).nullable(),
    isHeadOfFamily: z.enum(['yes', 'no']),
    dependentChildren: children,
    studentChildren: children,
    disabledChildren: children,
    taxRegime: z.enum(['SCALE', 'FLAT_15']),
    isCnssLiable: z.enum(['yes', 'no']),
  });
export type PaySimulationValues = z.infer<ReturnType<typeof paySimulationSchema>>;

/** What most of the employees are: somebody single, insured, on the scale. */
export const firstPayToSimulate = (period: string): Partial<PaySimulationValues> => ({
  period,
  isPaidNextMonth: 'no',
  allowances: null,
  exceptionalPay: null,
  exemptPay: null,
  isHeadOfFamily: 'no',
  dependentChildren: 0,
  studentChildren: 0,
  disabledChildren: 0,
  taxRegime: 'SCALE',
  isCnssLiable: 'yes',
});

/** What was typed, as the API takes it: an amount that is left empty is not sent. */
export const payToSimulate = (values: PaySimulationValues): PayToSimulate => ({
  ...values,
  allowances: values.allowances ?? undefined,
  exceptionalPay: values.exceptionalPay ?? undefined,
  exemptPay: values.exemptPay ?? undefined,
  isPaidNextMonth: values.isPaidNextMonth === 'yes',
  isHeadOfFamily: values.isHeadOfFamily === 'yes',
  isCnssLiable: values.isCnssLiable === 'yes',
});
