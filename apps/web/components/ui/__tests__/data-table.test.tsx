import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useRef, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { router } from '@/lib/api/__tests__/fake-navigation';

import { RowLink, Table, TableBody, TableHead, Td, Th, Tr } from '../data-table';

const onOpen = vi.fn();
const onRemind = vi.fn();

function Invoices() {
  return (
    <Table label="Factures">
      <TableHead>
        <Th>Famille</Th>
        <Th isNumber>Montant</Th>
        <Th isActions>Actions</Th>
      </TableHead>
      <TableBody>
        <Tr onOpen={onOpen}>
          <Td>Ben Ali</Td>
          <Td isNumber>120,000</Td>
          <Td>
            <button type="button" onClick={onRemind}>
              Relancer
            </button>
          </Td>
        </Tr>
        <Tr href="/billing/42">
          <Td>
            <RowLink label="Voir : Gharbi">Gharbi</RowLink>
          </Td>
          <Td isNumber>80,000</Td>
          <Td />
        </Tr>
        <Tr>
          <Td>Mrad</Td>
          <Td isNumber>0,000</Td>
          <Td />
        </Tr>
      </TableBody>
    </Table>
  );
}

const row = (family: string) => screen.getByRole('row', { name: new RegExp(family) });

beforeEach(() => {
  onOpen.mockClear();
  onRemind.mockClear();
  router.push.mockClear();
  window.getSelection()?.removeAllRanges();
});

describe('DataTable', () => {
  it('is a table with its name, in the box that scrolls sideways', () => {
    render(<Invoices />);

    const table = screen.getByRole('table', { name: 'Factures' });
    expect(table.parentElement).toHaveClass('relative', 'overflow-x-auto');
    expect(within(table).getAllByRole('row')).toHaveLength(4);
  });

  it('has one header: pale, without capitals, numbers at the end, actions only heard', () => {
    render(<Invoices />);

    const [family, amount, actions] = screen.getAllByRole('columnheader');
    expect(family).toHaveAttribute('scope', 'col');
    expect(family).toHaveClass('bg-sunken', 'text-sm', 'font-medium', 'text-muted-foreground');
    expect(family).toHaveClass('text-start');
    expect(family.className).not.toMatch(/uppercase/);
    expect(amount).toHaveClass('text-end');
    expect(within(actions).getByText('Actions')).toHaveClass('sr-only');
  });

  it('lines the numbers up on their last figure, in rows 44 pixels high', () => {
    render(<Invoices />);

    const amount = screen.getByRole('cell', { name: '120,000' });
    expect(amount).toHaveClass('h-11', 'text-end', 'tabular-nums');
  });

  it('opens a row with a click anywhere on it', async () => {
    render(<Invoices />);

    await userEvent.click(screen.getByText('Ben Ali'));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('opens a row with Enter, once the Tab key has reached it', async () => {
    const user = userEvent.setup();
    render(<Invoices />);

    await user.tab();
    expect(row('Ben Ali')).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('keeps the Enter that opens a window from the button the focus lands on', async () => {
    /** A row whose window takes the focus as soon as it opens, on the button that closes it. */
    function WithWindow() {
      const [isOpen, setIsOpen] = useState(false);
      const close = useRef<HTMLButtonElement>(null);
      useEffect(() => {
        if (isOpen) close.current?.focus();
      }, [isOpen]);
      return (
        <>
          <Table label="Fiches de paie">
            <TableBody>
              <Tr onOpen={() => setIsOpen(true)}>
                <Td>Novembre 2026</Td>
              </Tr>
            </TableBody>
          </Table>
          {isOpen && (
            <button ref={close} type="button" onClick={() => setIsOpen(false)}>
              Fermer
            </button>
          )}
        </>
      );
    }
    const user = userEvent.setup();
    render(<WithWindow />);

    row('Novembre 2026').focus();
    await user.keyboard('{Enter}');

    // The same press of the key would otherwise close what it has just opened.
    expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
  });

  it('opens a row that is not a page with the space bar too, as a button does', async () => {
    const user = userEvent.setup();
    render(<Invoices />);

    row('Ben Ali').focus();
    await user.keyboard(' ');

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('does not open the row for a click inside a dialog that the row holds', async () => {
    render(
      <Table label="Factures">
        <TableBody>
          <Tr onOpen={onOpen}>
            <Td>
              <div role="dialog" aria-label="Relancer">
                <p>Relancer la famille ?</p>
              </div>
            </Td>
          </Tr>
        </TableBody>
      </Table>,
    );

    await userEvent.click(screen.getByText('Relancer la famille ?'));

    expect(onOpen).not.toHaveBeenCalled();
  });

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['⌘', { metaKey: true }],
    ['Shift', { shiftKey: true }],
  ])('opens the page of a row elsewhere for a click with %s, as a link does', (_key, held) => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Invoices />);

    fireEvent.click(screen.getByText('80,000'), held);

    // The address carries the language, as the links of the site do.
    expect(opened).toHaveBeenCalledWith('/fr/billing/42', '_blank', 'noopener,noreferrer');
    expect(router.push).not.toHaveBeenCalled();
    opened.mockRestore();
  });

  it('opens the page of a row in another tab for a click of the middle button', () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Invoices />);

    fireEvent(screen.getByText('80,000'), new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    // The right button is for the menu of the browser.
    fireEvent(screen.getByText('80,000'), new MouseEvent('auxclick', { bubbles: true, button: 2 }));

    expect(opened).toHaveBeenCalledTimes(1);
    expect(opened).toHaveBeenCalledWith('/fr/billing/42', '_blank', 'noopener,noreferrer');
    expect(router.push).not.toHaveBeenCalled();
    opened.mockRestore();
  });

  it('leaves its own link to the browser: one tab opens for one click, not two', () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Invoices />);
    const [link] = screen.getAllByRole('link');

    fireEvent.click(link!, { ctrlKey: true });
    fireEvent(link!, new MouseEvent('auxclick', { bubbles: true, button: 1 }));

    expect(opened).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    opened.mockRestore();
  });

  it('keeps a held key away from a row that opens a panel, and from the buttons of a row', () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<Invoices />);

    fireEvent.click(screen.getByText('Ben Ali'), { ctrlKey: true });
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Relancer' }), { ctrlKey: true });

    expect(opened).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledTimes(1);
    opened.mockRestore();
  });

  it('goes to the page of a row that has an address, by a click anywhere on the row', async () => {
    const user = userEvent.setup();
    render(<Invoices />);

    await user.click(screen.getByText('80,000'));

    expect(router.push).toHaveBeenLastCalledWith('/billing/42');
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('gives a row that leads to a page a real link, which says what opens', () => {
    render(<Invoices />);

    const link = within(row('Gharbi')).getByRole('link', { name: 'Voir : Gharbi' });
    // Where the row goes: it is in the list of links, and the menu of the browser opens on it.
    expect(link).toHaveAttribute('href', '/billing/42');
    expect(link).toHaveTextContent('Gharbi');
    expect(link.className).toMatch(/focus-visible:outline/);
    expect(within(row('Gharbi')).getAllByRole('link')).toHaveLength(1);
  });

  it('makes one stop for the Tab key on such a row, on its link: the row is not one', async () => {
    const user = userEvent.setup();
    render(<Invoices />);

    // The row that opens a panel, its button, then the link of the row that leads to a page.
    await user.tab();
    expect(row('Ben Ali')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Relancer' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Voir : Gharbi' })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();

    expect(row('Gharbi')).not.toHaveAttribute('tabindex');
    expect(row('Gharbi')).not.toHaveAttribute('role');
  });

  it('does not open the page a second time for a click on the link of the row', () => {
    render(<Invoices />);

    // The link goes there by itself: the row does not push the same page beside it.
    fireEvent.click(screen.getByRole('link', { name: 'Voir : Gharbi' }));

    expect(router.push).not.toHaveBeenCalled();
  });

  it('leaves the keys to the link: Enter on a row that leads to a page is not heard twice', () => {
    render(<Invoices />);

    fireEvent.keyDown(row('Gharbi'), { key: 'Enter' });
    fireEvent.keyDown(row('Gharbi'), { key: ' ' });

    expect(router.push).not.toHaveBeenCalled();
  });

  it('writes the link of a row as plain words where the row leads nowhere', () => {
    render(
      <Table label="Factures">
        <TableBody>
          <Tr>
            <Td>
              <RowLink>Mrad</RowLink>
            </Td>
          </Tr>
          <Tr onOpen={onOpen}>
            <Td>
              <RowLink>Ben Ali</RowLink>
            </Td>
          </Tr>
        </TableBody>
      </Table>,
    );

    expect(screen.getByText('Mrad')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('leaves a button of the row to its own job', async () => {
    const user = userEvent.setup();
    render(<Invoices />);

    await user.click(screen.getByRole('button', { name: 'Relancer' }));
    expect(onRemind).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();

    screen.getByRole('button', { name: 'Relancer' }).focus();
    await user.keyboard('{Enter}');
    expect(onRemind).toHaveBeenCalledTimes(2);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not open the row of somebody who is selecting its text', () => {
    render(<Invoices />);
    const cell = screen.getByText('Ben Ali');
    window.getSelection()?.selectAllChildren(cell);

    fireEvent.click(cell);

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shows which rows open: the pointer, the focus and the Tab key tell them apart', () => {
    render(<Invoices />);

    expect(row('Ben Ali')).toHaveAttribute('tabindex', '0');
    expect(row('Ben Ali')).toHaveClass('cursor-pointer', 'hover:bg-accent');
    expect(row('Ben Ali').className).toMatch(/focus-visible:outline/);
    // A row that leads to a page shows the pointer, and where the keyboard is on its link.
    expect(row('Gharbi')).toHaveClass('cursor-pointer', 'hover:bg-accent');
    expect(row('Gharbi').className).toMatch(/has-\[a:focus-visible\]:bg-accent/);
    expect(row('Mrad')).not.toHaveAttribute('tabindex');
    expect(row('Mrad')).not.toHaveClass('cursor-pointer');
  });
});
