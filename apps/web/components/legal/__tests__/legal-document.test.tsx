import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { LegalDoc } from '@/lib/legal/content';
import { LegalDocument } from '../legal-document';

const DOC: LegalDoc = {
  slug: 'privacy',
  title: 'Vos données : qui les lit ?',
  updatedAt: '2026-12-25',
  intro: ['Klasso garde ceci :'],
  sections: [
    { heading: 'Vos droits', body: ['- Lire ; corriger', 'Écrivez-nous « sans attendre ».'] },
  ],
};

describe('LegalDocument', () => {
  it('keeps the signs of French punctuation on the line of their word', () => {
    const { container } = render(<LegalDocument doc={DOC} />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Vos données\u00a0: qui les lit\u00a0?',
    );
    expect(screen.getByRole('listitem').textContent).toBe('Lire\u00a0; corriger');
    expect(container.textContent).not.toMatch(/ [:;?!»]|« /);
  });
});
