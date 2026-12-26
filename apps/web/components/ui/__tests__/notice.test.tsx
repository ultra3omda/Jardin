import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Alert, AlertDescription, AlertTitle } from '../alert';
import { Notice, type NoticeRole } from '../notice';

const SHAPE: Record<NoticeRole, string> = {
  info: 'lucide-info',
  positive: 'lucide-check',
  caution: 'lucide-clock',
  negative: 'lucide-triangle-alert',
  neutral: 'lucide-minus',
};

describe('Notice', () => {
  it('is about something planned unless it says otherwise', () => {
    render(<Notice>Les données sont effacées chaque nuit.</Notice>);

    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('Les données sont effacées chaque nuit.');
    expect(notice).toHaveClass('bg-info-soft', 'text-info');
  });

  it.each(Object.keys(SHAPE) as NoticeRole[])(
    'says « %s » with a shape and a soft background',
    (role) => {
      render(<Notice role={role}>Le message</Notice>);

      const notice = screen.getByRole(role === 'negative' ? 'alert' : 'status');
      expect(notice).toHaveClass(`bg-${role}-soft`, `text-${role}`);
      expect(notice.querySelector('svg')).toHaveClass(SHAPE[role]);
      expect(notice.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    },
  );

  it('interrupts only for what needs an action', () => {
    render(
      <>
        <Notice role="caution">À surveiller</Notice>
        <Notice role="negative">La liste n’a pas pu être chargée.</Notice>
      </>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('À surveiller');
    expect(screen.getByRole('alert')).toHaveTextContent('La liste n’a pas pu être chargée.');
  });

  it('has a title before its sentence, and an action after', () => {
    render(
      <Notice title="École de démonstration." action={<button type="button">Réessayer</button>}>
        Les données sont effacées chaque nuit.
      </Notice>,
    );

    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent(
      /^École de démonstration\.\s*Les données sont effacées chaque nuit\.\s*Réessayer$/,
    );
    expect(within(notice).getByText('École de démonstration.')).toHaveClass('font-semibold');
    expect(within(notice).getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });

  it('is announced the way its page asks, and takes the look its place needs', () => {
    render(
      <Notice role="negative" announce="status" className="mt-4" id="refusal">
        Paiement refusé
      </Notice>,
    );

    const notice = screen.getByRole('status');
    expect(notice).toHaveClass('mt-4', 'bg-negative-soft');
    expect(notice).toHaveAttribute('id', 'refusal');
  });
});

describe('Alert, drawn by Notice', () => {
  it('still interrupts, whatever its look', () => {
    render(
      <Alert>
        <AlertDescription>Session expirée</AlertDescription>
      </Alert>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Session expirée');
    expect(screen.getByRole('alert')).toHaveClass('bg-info-soft');
  });

  it('is red when it refuses', () => {
    render(
      <Alert variant="destructive">
        <AlertTitle>Paiement refusé</AlertTitle>
        <AlertDescription>Le montant dépasse ce qui reste à payer.</AlertDescription>
      </Alert>,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('bg-negative-soft', 'text-negative');
    expect(within(alert).getByRole('heading', { name: 'Paiement refusé' })).toBeInTheDocument();
    expect(alert).toHaveTextContent('Le montant dépasse ce qui reste à payer.');
  });

  it('keeps the role and the attributes its page gives it', () => {
    render(
      <Alert role="status" className="mb-2" data-testid="notice">
        <AlertDescription>Vous êtes déconnecté.</AlertDescription>
      </Alert>,
    );

    expect(screen.getByRole('status')).toHaveClass('mb-2');
    expect(screen.getByRole('status')).toHaveAttribute('data-testid', 'notice');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('draws one shape: the one of its meaning, in place of the icon it was given', () => {
    render(
      <Alert variant="destructive">
        <svg data-testid="by-hand" />
        <AlertDescription>Appareil introuvable</AlertDescription>
      </Alert>,
    );

    const alert = screen.getByRole('alert');
    expect(alert.querySelectorAll('svg')).toHaveLength(1);
    expect(alert.querySelector('svg')).toHaveClass('lucide-triangle-alert');
  });
});
