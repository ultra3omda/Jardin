import { intlLocaleOf } from '@ecole-saas/shared';
import { useLocale } from 'next-intl';

import type { Payslip } from '@/lib/api/hr';
import { useFormats } from '@/lib/i18n/use-formats';

const MONTH_AND_YEAR = { month: 'long', year: 'numeric' } as const;

interface Months {
  /** `2026-11` in words: « novembre 2026 ». */
  monthText: (period: string) => string;
  /** The same at the start of a line. */
  monthTitle: (period: string) => string;
}

export function useMonths(): Months {
  const { day } = useFormats();
  const locale = useLocale();
  const monthText = (period: string) => day(`${period}-01`, MONTH_AND_YEAR);
  return {
    monthText,
    monthTitle: (period) => {
      const text = monthText(period);
      return text.charAt(0).toLocaleUpperCase(intlLocaleOf(locale)) + text.slice(1);
    },
  };
}

/** Whose payslip it is, and for which month: what each sentence about it is given. */
export function useWhose({ employeeName: name, period }: Payslip): { name: string; month: string } {
  const { monthText } = useMonths();
  return { name, month: monthText(period) };
}
