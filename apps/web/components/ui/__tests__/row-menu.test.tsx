import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pencil } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from '@/lib/api/__tests__/fake-navigation';

import { Table, TableBody, Td, Tr } from '../data-table';
import { RowMenu } from '../row-menu';

const edit = vi.fn();
const remove = vi.fn();

function Line({ isClosed = false }: { isClosed?: boolean }) {
  return (
    <Table label="Enseignants">
      <TableBody>
        <Tr href="/teachers/1">
          <Td>
            <RowMenu
              name="Mouna Ayadi"
              actions={[
                { label: 'Modifier', icon: Pencil, onSelect: edit },
                !isClosed && { label: 'Matières', onSelect: vi.fn(), isDisabled: true },
                { label: 'Supprimer', onSelect: remove, isDestructive: true },
              ]}
            />
          </Td>
        </Tr>
      </TableBody>
    </Table>
  );
}

const button = () => screen.getByRole('button', { name: 'Actions : Mouna Ayadi' });

describe('RowMenu', () => {
  beforeEach(() => vi.clearAllMocks());

  it('says whose actions it holds, and shows them once it is opened', async () => {
    render(<Line />);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await userEvent.click(button());

    const menu = screen.getByRole('menu', { name: 'Mouna Ayadi' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Modifier', 'Matières', 'Supprimer']);
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    // The box of the table would cut it.
    expect(screen.getByRole('table')).not.toContainElement(menu);
  });

  it('does what is chosen, closes, and does not open the line it is on', async () => {
    render(<Line />);
    await userEvent.click(button());
    await userEvent.click(screen.getByRole('menuitem', { name: 'Supprimer' }));

    expect(remove).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
    expect(button()).toHaveFocus();
  });

  it('is walked through with the arrows, over what is switched off', async () => {
    render(<Line />);
    button().focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('menuitem', { name: 'Modifier' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Supprimer' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Modifier' })).toHaveFocus();
    await userEvent.keyboard('{End}{Enter}');
    expect(remove).toHaveBeenCalledOnce();
  });

  it.each(['{Escape}', '{Tab}'])('closes with %s', async (key) => {
    render(<Line />);
    await userEvent.click(button());
    await userEvent.keyboard(key);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes when the person presses elsewhere, or when the page moves', async () => {
    render(<Line />);
    await userEvent.click(button());
    await userEvent.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await userEvent.click(button());
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(await screen.findByRole('button', { name: /Actions/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('keeps a press beside it from what lies under', async () => {
    const onUnder = vi.fn();
    render(
      <div onClick={onUnder} onAuxClick={onUnder}>
        <Line />
      </div>,
    );
    await userEvent.click(button());
    onUnder.mockClear();

    await userEvent.click(document.querySelector('[data-menu-veil]')!);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(button()).toHaveFocus();

    // The middle button of a mouse opens a line in another tab: not from its menu.
    await userEvent.click(button());
    onUnder.mockClear();
    await userEvent.pointer({ keys: '[MouseMiddle]', target: screen.getAllByRole('menuitem')[0]! });
    expect(onUnder).not.toHaveBeenCalled();
  });

  it('can be left with the keyboard when nothing in it can be chosen', async () => {
    render(
      <RowMenu
        name="Mouna Ayadi"
        actions={[{ label: 'Lier', onSelect: vi.fn(), isDisabled: true }]}
      />,
    );
    await userEvent.click(button());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('leaves out what does not apply, and has no button when nothing does', async () => {
    const { rerender } = render(<Line isClosed />);
    await userEvent.click(button());
    expect(screen.queryByRole('menuitem', { name: 'Matières' })).not.toBeInTheDocument();

    rerender(<RowMenu name="Mouna Ayadi" actions={[false, null]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
