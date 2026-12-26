import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Button, buttonVariants } from '../button';

describe('Button', () => {
  it('is 44 pixels high, 36 in a dense table, 52 where it leads the screen', () => {
    expect(buttonVariants()).toContain('h-11');
    expect(buttonVariants({ size: 'sm' })).toContain('h-9');
    expect(buttonVariants({ size: 'lg' })).toContain('h-[3.25rem]');
    expect(buttonVariants({ size: 'icon' })).toContain('h-11 w-11');
  });

  it('has one main colour: the former coral is the colour that acts', () => {
    const size = { size: 'default' } as const;
    expect(buttonVariants({ variant: 'accent', ...size })).toBe(
      buttonVariants({ variant: 'default', ...size }),
    );
  });

  it('says it is switched off by its colour, not by an opacity', () => {
    expect(buttonVariants()).toContain('disabled:bg-sunken');
    expect(buttonVariants()).toContain('disabled:text-disabled');
    expect(buttonVariants()).not.toMatch(/opacity/);
  });

  it('sends its click, and submits its form', () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" onClick={onClick}>
          Enregistrer
        </Button>
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  describe('while it loads', () => {
    it('keeps its name, says it is busy and shows a wheel', () => {
      render(<Button loading>Enregistrer</Button>);

      const button = screen.getByRole('button', { name: 'Enregistrer' });
      expect(button).toHaveAttribute('aria-busy', 'true');
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });

    it('keeps its width: its words stay in place, unseen, under the wheel', () => {
      render(<Button loading>Enregistrer la facture</Button>);

      const words = screen.getByText('Enregistrer la facture');
      expect(words).toHaveClass('opacity-0');
      expect(words.parentElement).toHaveClass('relative');
    });

    it('keeps the focus: a button that is switched off would lose it', () => {
      render(<Button loading>Enregistrer</Button>);

      const button = screen.getByRole('button', { name: 'Enregistrer' });
      button.focus();

      expect(button).not.toBeDisabled();
      expect(button).toHaveFocus();
    });

    it('ignores the clicks, and does not send its form a second time', () => {
      const onClick = vi.fn();
      const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
      render(
        <form onSubmit={onSubmit}>
          <Button type="submit" loading onClick={onClick}>
            Enregistrer
          </Button>
        </form>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

      expect(onClick).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('shows no wheel and says nothing when it does not load', () => {
      render(<Button>Enregistrer</Button>);

      const button = screen.getByRole('button', { name: 'Enregistrer' });
      expect(button).not.toHaveAttribute('aria-busy');
      expect(button).not.toHaveAttribute('aria-disabled');
      expect(button.querySelector('svg')).toBeNull();
    });
  });
});
