/** The totals of a school: two on a line, unless one of them is wider than half a small phone. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import type { ComponentProps } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';

import { formatAmount } from '@/lib/school/money';
import { render } from '@/lib/test-utils/render';
import { InvoiceTotals } from '../invoice-totals';

const BILLED = 1234567.89;
const STATS = {
  isLoading: false,
  data: { totalBilled: BILLED, totalPaid: 150, totalPending: 200.5, totalOverdue: 100 },
} as ComponentProps<typeof InvoiceTotals>['stats'];

const isBilled = (text: unknown) => text === formatAmount(BILLED);

it('gives a total the room it needs, or its last figures go to the next line', async () => {
  const screen = await render(<InvoiceTotals stats={STATS} />);
  const [box] = screen.root.findAll(
    ({ type, children }) =>
      (type as unknown) === 'View' &&
      children.some((child) => typeof child !== 'string' && isBilled(child.props.children)),
  );

  const { width, minWidth } = StyleSheet.flatten(box!.props.style as ViewStyle);
  expect({ width, minWidth }).toEqual({ width: undefined, minWidth: '47.5%' });
});
