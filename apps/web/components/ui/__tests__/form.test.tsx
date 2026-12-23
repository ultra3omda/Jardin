import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../form';
import { Input } from '../input';

const schema = z.object({
  name: z.string().min(1, 'Le nom est requis'),
  phone: z.string().optional(),
});

function SupplierForm() {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', phone: '' },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(() => {})}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Nom</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormDescription>Tel qu&apos;il figure sur la facture.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Téléphone</FormLabel>
              <FormControl>
                <Input {...field} />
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

describe('Form', () => {
  it('announces the error of a field and ties it to the field, next to its hint', async () => {
    render(<SupplierForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Le nom est requis');
    const name = screen.getByRole('textbox', { name: 'Nom' });
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription("Tel qu'il figure sur la facture. Le nom est requis");
    await waitFor(() => expect(name).toHaveFocus());
  });

  it('says which fields are required, on screen and to assistive technologies', () => {
    render(<SupplierForm />);
    expect(screen.getAllByText('(obligatoire)')).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Nom' })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Téléphone' })).not.toBeRequired();
  });

  it('keeps the marker out of the label, so that the label alone names the field', () => {
    render(<SupplierForm />);
    expect(screen.getByLabelText('Nom')).toHaveAccessibleName('Nom');
  });
});
