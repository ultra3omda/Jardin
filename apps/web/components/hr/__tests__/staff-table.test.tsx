import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';

import { StaffTable } from '../staff-table';

it('is reached from the keyboard, to scroll it on a narrow screen where nothing in it can be', async () => {
  render(
    <StaffTable label="Mon contrat" columns={['Poste', 'Salaire']}>
      <tr>
        <td>Enseignant</td>
        <td>1 250,500 TND</td>
      </tr>
    </StaffTable>,
  );

  await userEvent.tab();

  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Mon contrat' }));
  expect(document.activeElement).toContainElement(screen.getByRole('table'));
});
