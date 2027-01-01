import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { aPayslip } from '@/app/[locale]/(app)/hr/__tests__/staff-file';
import type { PayslipLine } from '@/lib/api/hr';
import { inLocale } from '@/lib/test-utils/in-locale';

import { PayslipSheet } from '../payslip-sheet';

it('shows the code of a kind of line that is newer than the page, rather than a gain', () => {
  const kind = 'IN_KIND' as PayslipLine['kind'];
  const line = { id: 'line-9', label: 'Panier', kind, amount: '40' };

  render(inLocale(<PayslipSheet payslip={aPayslip({ components: [line] })} />, 'fr'));

  expect(screen.getByRole('rowheader', { name: 'Panier (IN_KIND)' })).toBeInTheDocument();
});

it('says above the lines of a draft that the salary changed during its month', () => {
  const salaryChange = { effectiveOn: '2026-11-16', before: '1100' };

  render(inLocale(<PayslipSheet payslip={aPayslip({ salaryChange })} />, 'fr'));

  const said = screen.getByText(/Le salaire de base passe de/).textContent?.replace(/\s/g, ' ');
  expect(said).toContain('de 1 100,000 TND à 1 250,500 TND le 16/11/2026');
});

it('says above the lines of a draft how many hours it counts when they are paid one by one', () => {
  const hourlyPay = { rate: '12.5', weeklyHours: 18, monthlyHours: '78' };

  render(inLocale(<PayslipSheet payslip={aPayslip({ hourlyPay })} />, 'fr'));

  const said = screen.getByText(/Payé à l'heure/).textContent?.replace(/\s/g, ' ');
  expect(said).toContain('12,500 TND : la fiche compte 78 heures, un mois moyen à 18 heures');
});
