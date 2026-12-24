import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Tabs } from '../tabs';

const TABS = [
  { id: 'menus', label: 'Menus' },
  { id: 'diets', label: 'Régimes' },
  { id: 'orders', label: 'Réservations' },
];

function Canteen({ tabs = TABS }: { tabs?: typeof TABS }) {
  const [active, setActive] = useState(tabs[0].id);
  return (
    <Tabs label="Cantine" tabs={tabs} active={active} onChange={setActive}>
      <p>Contenu : {active}</p>
      <button type="button">Ajouter</button>
    </Tabs>
  );
}

const tab = (name: string) => screen.getByRole('tab', { name });

afterEach(() => document.documentElement.removeAttribute('dir'));

describe('Tabs', () => {
  it('ties each tab to what it shows', async () => {
    render(<Canteen />);
    expect(screen.getByRole('tablist', { name: 'Cantine' })).toBeInTheDocument();
    expect(tab('Menus')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Menus' })).toHaveTextContent('Contenu : menus');
    expect(tab('Menus')).toHaveAttribute('aria-controls', screen.getByRole('tabpanel').id);

    await userEvent.click(tab('Régimes'));

    expect(tab('Régimes')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Régimes' })).toHaveTextContent('Contenu : diets');
  });

  it('is a single stop of the Tab key, the arrows going from one tab to the next', async () => {
    const user = userEvent.setup();
    render(<Canteen />);
    await user.tab();
    expect(tab('Menus')).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(tab('Régimes')).toHaveFocus();
    expect(tab('Régimes')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(tab('Réservations')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tab('Menus')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(tab('Réservations')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tab('Menus')).toHaveFocus();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Ajouter' })).toHaveFocus();
  });

  it('follows the direction of the page: in Arabic, the next tab is on the left', async () => {
    document.documentElement.dir = 'rtl';
    const user = userEvent.setup();
    render(<Canteen />);
    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(tab('Régimes')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tab('Menus')).toHaveFocus();
  });

  it('shows the content alone when there is nothing to choose', () => {
    render(<Canteen tabs={TABS.slice(0, 1)} />);
    expect(screen.getByText('Contenu : menus')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tabpanel')).toBeNull();
  });
});
