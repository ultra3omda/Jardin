import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { goTo } from '@/lib/api/__tests__/fake-address';
import { closeSchool, fakeSchoolApi, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import CanteenPage from '../canteen/page';
import HealthPage from '../health/page';
import SecurityPage from '../security/page';
import TransportPage from '../transport/page';

// The tab that is shown is in the address.
vi.mock('next/navigation', () => import('@/lib/api/__tests__/fake-address'));

const PAGES: [name: string, Page: ComponentType, tabs: string[]][] = [
  ['cantine', CanteenPage, ['Menus', 'Régimes']],
  ['santé', HealthPage, ['Infirmerie', 'Vaccinations', 'Dossiers de santé']],
  ['sécurité', SecurityPage, ['Incidents', 'Visiteurs', 'Exercices']],
  ['transport', TransportPage, ['Lignes', 'Affectations']],
];

/** What `?tab=` calls the last tab of each page. */
const LAST_TAB: Record<string, string> = {
  cantine: 'diets',
  santé: 'records',
  sécurité: 'drills',
  transport: 'assignments',
};

const selectedTab = () => screen.getByRole('tab', { selected: true });

beforeEach(() => goTo('/fr/page'));
afterEach(closeSchool);

describe('la page santé', () => {
  const reminder = /Ne les transmettez à personne/;

  it('reminds the staff that what they read is confidential', () => {
    signIn('STAFF');
    fakeSchoolApi({});
    renderScreen(<HealthPage />);

    expect(screen.getByText(reminder)).toBeInTheDocument();
  });

  it('does not tell parents to keep the health of their own child to themselves', () => {
    signIn('PARENT');
    fakeSchoolApi({});
    renderScreen(<HealthPage />);

    expect(screen.queryByText(reminder)).not.toBeInTheDocument();
    expect(screen.getByText(/santé de vos enfants/)).toBeInTheDocument();
  });
});

describe.each(PAGES)('les onglets de la page %s', (_, Page, tabs) => {
  it('are one stop of the Tab key, and the arrows go from one to the next', async () => {
    signIn('STAFF');
    fakeSchoolApi({});
    const user = userEvent.setup();
    renderScreen(<Page />);

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(tabs);
    for (const tab of tabs) {
      expect(selectedTab()).toHaveTextContent(tab);
      expect(screen.getByRole('tabpanel', { name: tab })).toBeInTheDocument();
      expect(screen.getAllByRole('tab').filter(({ tabIndex }) => tabIndex === 0)).toHaveLength(1);
      selectedTab().focus();
      await user.keyboard('{ArrowRight}');
    }
    expect(selectedTab()).toHaveTextContent(tabs[0]);
    expect(selectedTab()).toHaveFocus();
  });

  it('keeps the chosen tab in the address, so that reloading the page shows it again', async () => {
    signIn('STAFF');
    fakeSchoolApi({});
    const user = userEvent.setup();
    const last = tabs.at(-1) ?? '';
    const { unmount } = renderScreen(<Page />);

    await user.click(screen.getByRole('tab', { name: last }));
    expect(selectedTab()).toHaveTextContent(last);
    expect(window.location.search).toBe(`?tab=${LAST_TAB[_]}`);

    // The page is loaded again, at the same address.
    unmount();
    renderScreen(<Page />);
    expect(selectedTab()).toHaveTextContent(last);
  });

  it('opens on its first tab when the address names none, or one it does not have', () => {
    signIn('STAFF');
    fakeSchoolApi({});
    goTo('/fr/page?tab=nothing');
    renderScreen(<Page />);

    expect(selectedTab()).toHaveTextContent(tabs[0]);
  });
});
