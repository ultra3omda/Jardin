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
