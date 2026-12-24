import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { CrudModal } from '@/components/crud/crud-modal';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

import { ComboPicker } from '../combo-picker';

const PARENTS = [
  { value: 'p1', label: 'Salma Ben Ali', hint: 'salma@example.com' },
  { value: 'p2', label: 'Karim Jaziri', hint: 'karim@example.com' },
  { value: 'p3', label: 'Salim Trabelsi', hint: 'salim@example.com' },
];

function ParentField({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <label htmlFor="parent">Parent</label>
      <ComboPicker id="parent" options={PARENTS} value={value} onChange={setValue} />
      <button type="button">Suivant</button>
    </>
  );
}

const picker = () => screen.getByRole('combobox', { name: 'Parent' });
const searchBox = () => screen.getByRole('combobox', { name: 'Rechercher' });
const highlighted = () =>
  document.getElementById(searchBox().getAttribute('aria-activedescendant') ?? '');

describe('ComboPicker', () => {
  it('lets a keyboard user find and choose an option, then says what is chosen', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    expect(picker()).toHaveAttribute('aria-expanded', 'false');

    await user.tab();
    await user.keyboard('{Enter}');
    expect(picker()).toHaveAttribute('aria-expanded', 'true');
    expect(searchBox()).toHaveFocus();
    await user.keyboard('sal{ArrowDown}{Enter}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(picker()).toHaveFocus();
    expect(picker()).toHaveTextContent('Salim Trabelsi');
  });

  it('finds a person whatever the accents, the case and the order of the names', async () => {
    const user = userEvent.setup();
    const people = [{ value: 'p4', label: 'Hélène Émani', hint: 'helene@example.com' }, ...PARENTS];
    render(<ComboPicker id="parent" options={people} value="" onChange={vi.fn()} />);

    await user.click(screen.getByRole('combobox'));
    await user.type(searchBox(), 'emani HELENE');

    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option')).toHaveTextContent('Hélène Émani');
  });

  it('opens with the down arrow, as a list does', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    expect(searchBox()).toHaveFocus();
  });

  it('points assistive technologies at the highlighted option, round the list', async () => {
    const user = userEvent.setup();
    render(<ParentField initial="p2" />);
    await user.click(picker());

    expect(highlighted()).toHaveTextContent('Karim Jaziri');
    expect(highlighted()).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    expect(highlighted()).toHaveTextContent('Salim Trabelsi');
    expect(highlighted()).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{ArrowDown}');
    expect(highlighted()).toHaveTextContent('Salma Ben Ali');
    await user.keyboard('{ArrowUp}');
    expect(highlighted()).toHaveTextContent('Salim Trabelsi');
  });

  it('announces how many options match', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    await user.click(picker());
    await user.keyboard('sal');
    expect(screen.getByRole('status')).toHaveTextContent('2 résultats');
    await user.keyboard('ma');
    expect(screen.getByRole('status')).toHaveTextContent('1 résultat');
    await user.keyboard('zzz');
    expect(screen.getByRole('status')).toHaveTextContent('Aucun résultat.');
    expect(searchBox()).not.toHaveAttribute('aria-activedescendant');
  });

  it('can be cleared with the keyboard', async () => {
    const user = userEvent.setup();
    render(<ParentField initial="p1" />);
    await user.tab();
    expect(picker()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Effacer Salma Ben Ali' })).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(picker()).toHaveTextContent('Sélectionner…');
    expect(picker()).toHaveFocus();
    expect(screen.queryByRole('button', { name: /Effacer/ })).not.toBeInTheDocument();
  });

  it('goes on to the next field with Tab, without a stop on each option', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    await user.click(picker());
    await user.tab();
    expect(screen.getByRole('button', { name: 'Suivant' })).toHaveFocus();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes on a click elsewhere and leaves the focus there', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    await user.click(picker());
    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suivant' })).toHaveFocus();
  });

  it('chooses with the mouse', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    await user.click(picker());
    await user.click(screen.getByRole('option', { name: 'Karim Jaziri karim@example.com' }));
    expect(picker()).toHaveTextContent('Karim Jaziri');
    expect(picker()).toHaveFocus();
  });

  it('closes only the list with Escape, not the dialog around it', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <CrudModal open title="Nouvel élève" onClose={onClose}>
        <ParentField />
      </CrudModal>,
    );
    await user.click(picker());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(picker()).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not submit the form when Enter is pressed in the search box', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ParentField />
        <button type="submit">Créer</button>
      </form>,
    );
    await user.click(picker());
    await user.keyboard('personne{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(searchBox()).toHaveFocus();
  });

  it('is described, marked as required and focused by the form when it is missing', async () => {
    const user = userEvent.setup();
    render(<EnrolmentForm />);
    await user.click(screen.getByRole('button', { name: 'Créer' }));

    await waitFor(() => expect(picker()).toHaveFocus());
    expect(picker()).toBeRequired();
    expect(picker()).toBeInvalid();
    expect(picker()).toHaveAccessibleDescription('Parent requis');
  });

  it('cannot be opened or cleared while disabled', async () => {
    const user = userEvent.setup();
    render(
      <ComboPicker disabled options={PARENTS} value="p1" onChange={() => {}} aria-label="Parent" />,
    );
    await user.click(picker());
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Effacer/ })).not.toBeInTheDocument();
  });

  it('only holds options in its list', async () => {
    const user = userEvent.setup();
    render(<ParentField />);
    await user.click(picker());
    const list = screen.getByRole('listbox');
    expect(within(list).getAllByRole('option')).toHaveLength(list.children.length);
    expect(within(list).queryByRole('button')).not.toBeInTheDocument();
  });
});

const schema = z.object({ parentId: z.string().min(1, 'Parent requis') });

function EnrolmentForm() {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { parentId: '' },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(() => {})}>
        <FormField
          control={form.control}
          name="parentId"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Parent</FormLabel>
              <FormControl>
                <ComboPicker
                  ref={field.ref}
                  options={PARENTS}
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <button type="submit">Créer</button>
      </form>
    </Form>
  );
}
