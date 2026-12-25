import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Input } from '@/components/ui/input';

import { FormField } from '../form-page';

vi.mock('@/i18n/routing', () => ({ Link: () => null }));

describe('FormField', () => {
  it.each([
    ['an input', <input key="a" />],
    ['a select', <select key="b" />],
    ['a text area', <textarea key="c" />],
    ['a component', <Input key="d" />],
  ])('names %s with its label', async (_, control) => {
    render(<FormField label="Prénom">{control}</FormField>);
    await userEvent.click(screen.getByText('Prénom'));
    expect(screen.getByLabelText('Prénom')).toHaveFocus();
  });

  it('describes the control with the hint and the error, and announces the error', () => {
    render(
      <FormField label="Adresse" hint="Lettres et chiffres." error="Cette adresse est prise.">
        <input />
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: 'Adresse' });
    expect(input).toHaveAccessibleDescription('Lettres et chiffres. Cette adresse est prise.');
    expect(input).toBeInvalid();
    expect(screen.getByRole('alert')).toHaveTextContent('Cette adresse est prise.');
  });

  it('keeps the id and the description the page gave to the control', () => {
    render(
      <>
        <FormField label="Montant" hint="Hors taxes.">
          <input id="amount" aria-describedby="currency" />
        </FormField>
        <p id="currency">En dinars.</p>
      </>,
    );
    const input = screen.getByLabelText('Montant');
    expect(input).toHaveAttribute('id', 'amount');
    expect(input).toHaveAccessibleDescription('En dinars. Hors taxes.');
  });

  it('marks a required control in words, without changing its name', () => {
    render(
      <>
        <FormField label="Nom">
          <input required />
        </FormField>
        <FormField label="Notes">
          <input />
        </FormField>
      </>,
    );
    expect(screen.getAllByText('(obligatoire)')).toHaveLength(1);
    expect(screen.getByLabelText('Nom')).toHaveAccessibleName('Nom');
  });

  it('names a group when there is more than one control', () => {
    render(
      <FormField label="Couleur principale" hint="Boutons et liens.">
        <input type="color" aria-label="Nuancier" />
        <input aria-label="Code hexadécimal" />
      </FormField>,
    );
    const group = screen.getByRole('group', { name: 'Couleur principale' });
    expect(group).toHaveAccessibleDescription('Boutons et liens.');
    expect(screen.getByRole('textbox', { name: 'Code hexadécimal' })).toBeInTheDocument();
  });

  it('leaves a control that already sits in its own label alone', () => {
    render(
      <FormField label="Fichier du contrat">
        <div>
          <label>
            <input type="file" /> Choisir le fichier
          </label>
        </div>
      </FormField>,
    );
    expect(screen.getByRole('group', { name: 'Fichier du contrat' })).toBeInTheDocument();
    expect(screen.getByLabelText('Choisir le fichier')).toHaveAttribute('type', 'file');
  });
});
