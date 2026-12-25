import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { renderInLocale } from '@/lib/test-utils/render-in-locale';

import { FilePick } from '../file-pick';

const PDF = new File(['%PDF'], 'fiche.pdf', { type: 'application/pdf' });

it('gives the file chosen, and takes the same one again after a refusal', async () => {
  const onPick = vi.fn();
  renderInLocale(
    <FilePick label="Joindre" accept=".pdf" isSending={false} onPick={onPick} />,
    'fr',
  );
  const field = screen.getByLabelText<HTMLInputElement>('Joindre');

  await userEvent.upload(field, PDF);

  expect(onPick).toHaveBeenCalledWith([PDF]);
  expect(field.value).toBe('');
});

it('keeps its hidden field inside its own button', () => {
  renderInLocale(
    <FilePick label="Joindre" accept=".pdf" isSending={false} onPick={vi.fn()} />,
    'fr',
  );

  // Out of the flow, it would belong to the window: that one then slides up, title included, and
  // somebody who comes with the keyboard does not see the button.
  expect(screen.getByLabelText('Joindre').parentElement).toHaveClass('relative');
});
