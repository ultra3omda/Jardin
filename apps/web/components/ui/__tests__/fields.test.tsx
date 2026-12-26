import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';

import { SELECT_CLASS, TEXTAREA_CLASS } from '../field-styles';
import { Input } from '../input';
import { Select } from '../select';

const LOOK = [
  'rounded-md',
  'border-control',
  'bg-card',
  'text-base',
  'sm:text-sm',
  'focus-visible:ring-2',
  'focus-visible:ring-offset-2',
  'aria-[invalid=true]:border-negative',
  'disabled:bg-sunken',
  'disabled:text-disabled',
];

describe('A field', () => {
  it('is 44 pixels high, with an outline, a ring under the keyboard and red when refused', () => {
    render(<Input aria-label="Nom" aria-invalid="true" />);

    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveClass('h-11', ...LOOK);
    expect(screen.getByRole('textbox', { name: 'Nom' })).toBeInvalid();
  });

  it('says it is switched off by its colour, not by an opacity', () => {
    render(<Input aria-label="Nom" disabled />);

    expect(screen.getByRole('textbox').className).not.toMatch(/opacity/);
  });

  it('takes the look its place needs', () => {
    render(<Input aria-label="Code" className="w-32 font-mono" />);

    expect(screen.getByRole('textbox')).toHaveClass('w-32', 'font-mono');
    expect(screen.getByRole('textbox')).not.toHaveClass('w-full');
  });
});

describe('Select', () => {
  function levels(props?: React.ComponentProps<typeof Select>) {
    return render(
      <Select aria-label="Niveau" defaultValue="cp" {...props}>
        <option value="ps">Petite section</option>
        <option value="cp">CP</option>
      </Select>,
    );
  }

  it('is the list of the browser, with the look and the height of a field', () => {
    levels();

    const list = screen.getByRole('combobox', { name: 'Niveau' });
    expect(list.tagName).toBe('SELECT');
    expect(list).toHaveValue('cp');
    expect(list).toHaveClass('h-11', 'appearance-none', ...LOOK);
  });

  it('draws its own chevron at the end of the field, whichever way the page runs', () => {
    levels();

    const chevron = screen.getByRole('combobox').parentElement?.querySelector('svg');
    expect(chevron).toHaveAttribute('aria-hidden', 'true');
    expect(chevron).toHaveClass('end-3', 'pointer-events-none');
    expect(screen.getByRole('combobox')).toHaveClass('pe-10');
  });

  it('gives its field to the form that asks for it', () => {
    const ref = createRef<HTMLSelectElement>();
    levels({ ref, id: 'level', 'aria-invalid': true, boxClassName: 'w-auto' });

    expect(ref.current).toBe(screen.getByRole('combobox'));
    expect(ref.current).toHaveAttribute('id', 'level');
    expect(ref.current).toBeInvalid();
    expect(ref.current?.parentElement).toHaveClass('w-auto');
    expect(ref.current?.parentElement).not.toHaveClass('w-full');
  });
});

describe('The fields written by hand', () => {
  it('look like the others', () => {
    for (const name of LOOK) {
      expect(SELECT_CLASS.split(' ')).toContain(name);
      expect(TEXTAREA_CLASS.split(' ')).toContain(name);
    }
    expect(SELECT_CLASS.split(' ')).toContain('h-11');
  });
});
