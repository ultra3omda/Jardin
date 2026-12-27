import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { SectionTabs } from '../section-tabs';

vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const SECTIONS = {
  leaves: { label: 'Congés', Section: () => <p>Les congés</p> },
  payslips: { label: 'Fiches de paie', Section: () => <p>Les fiches</p> },
};

function openAt(address: string) {
  goTo(address);
  render(<SectionTabs label="Dossier" sections={SECTIONS} />);
}

/** What the page shows, and which tab says so. */
const shown = () => [
  screen.getByRole('tabpanel').textContent,
  screen.getByRole('tab', { selected: true }).textContent,
];

describe('the parts of a file', () => {
  it.each([
    ['/fr/hr?tab=payslips', ['Les fiches', 'Fiches de paie']],
    ['/fr/hr', ['Les congés', 'Congés']],
    ['/fr/hr?tab=nothing', ['Les congés', 'Congés']],
    ['/fr/hr?tab=toString', ['Les congés', 'Congés']],
  ])('opens %s on what it names, else on the first part', (address, part) => {
    openAt(address);

    expect(shown()).toEqual(part);
  });

  it('keeps the part in the address, so that reloading the page shows it again', async () => {
    openAt('/fr/hr');
    await userEvent.click(screen.getByRole('tab', { name: 'Fiches de paie' }));

    expect(shown()).toEqual(['Les fiches', 'Fiches de paie']);
    expect(window.location.pathname + window.location.search).toBe('/fr/hr?tab=payslips');
  });

  it('follows a link to another part of the page that is already open', () => {
    openAt('/fr/hr?tab=payslips');
    act(() => goTo('/fr/hr?tab=leaves'));

    expect(shown()).toEqual(['Les congés', 'Congés']);
  });

  it('has the title of the page above its tabs, the same for every part', async () => {
    openAt('/fr/hr');
    const title = screen.getByRole('heading', { level: 1, name: 'Dossier' });
    const isBefore = (one: Element, other: Element) =>
      Boolean(one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(isBefore(title, screen.getByRole('tablist'))).toBe(true);

    await userEvent.click(screen.getByRole('tab', { name: 'Fiches de paie' }));

    expect(screen.getByRole('heading', { level: 1 })).toBe(title);
  });
});
