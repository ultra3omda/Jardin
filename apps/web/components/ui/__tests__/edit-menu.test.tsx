import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { choicesOf, inMenu } from '@/lib/test-utils/row-menu';

import { EditMenu } from '../edit-menu';

describe('EditMenu', () => {
  it('corrects, then what else can be done, and deletes last', async () => {
    const [onEdit, onSelect, onDelete] = [vi.fn(), vi.fn(), vi.fn()];
    render(
      <EditMenu
        name="Dictée"
        onEdit={onEdit}
        onDelete={onDelete}
        others={[{ label: 'Clôturer', onSelect }, false]}
      />,
    );

    expect(await choicesOf(userEvent, 'Dictée')).toEqual(['Modifier', 'Clôturer', 'Supprimer']);
    await userEvent.click(await inMenu(userEvent, 'Supprimer', 'Dictée'));
    expect([onEdit, onSelect, onDelete].map((act) => act.mock.calls.length)).toEqual([0, 0, 1]);
  });

  it('does not delete for whoever may not', async () => {
    render(<EditMenu name="Dictée" onEdit={vi.fn()} />);

    expect(await choicesOf(userEvent, 'Dictée')).toEqual(['Modifier']);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
