import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FeeTable } from '../_components/fee-table';

describe('The table of a page about fees', () => {
  it('keeps in its frame what is only heard: on a phone the whole page slid with it', () => {
    render(
      <FeeTable label="Frais" columns={[{ name: 'Actions', isUntitled: true }]}>
        {null}
      </FeeTable>,
    );

    expect(screen.getByText('Actions')).toHaveClass('sr-only');
    expect(screen.getByRole('group', { name: 'Frais' })).toHaveClass('relative', 'overflow-x-auto');
  });
});
