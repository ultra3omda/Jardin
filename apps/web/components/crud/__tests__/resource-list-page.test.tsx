import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button } from '@/components/ui/button';
import fr from '@/messages/fr/index';

import { ResourceListPage, type ResourceListPageProps } from '../resource-list-page';

const add = { label: 'Ajouter un menu', onClick: () => undefined };

function show(props: Partial<ResourceListPageProps>) {
  return render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <ResourceListPage
        title="Menus"
        action={<Button>Ajouter un menu</Button>}
        isLoading={false}
        isError={false}
        isEmpty={false}
        onRetry={() => undefined}
        emptyTitle="Aucun menu"
        emptyDescription="Les menus de la semaine apparaîtront ici."
        emptyAction={add}
        {...props}
      >
        <p>Les menus</p>
      </ResourceListPage>
    </NextIntlClientProvider>,
  );
}

const buttons = () => screen.getAllByRole('button').map((button) => button.textContent);

afterEach(() => vi.useRealTimers());

describe('A list page', () => {
  it('shows its rows under one head, with the button of the page', () => {
    show({});

    expect(screen.getByRole('heading', { level: 1, name: 'Menus' })).toBeVisible();
    expect(screen.getByText('Les menus')).toBeVisible();
    expect(buttons()).toEqual(['Ajouter un menu']);
  });

  it('shows one button when it is empty: the one that fills it, under its title and sentence', () => {
    show({ isEmpty: true });

    const empty = screen.getByRole('status', { name: 'Aucun menu' });
    expect(empty).toHaveTextContent('Les menus de la semaine apparaîtront ici.');
    expect(buttons()).toEqual(['Ajouter un menu']);
    expect(empty).toContainElement(screen.getByRole('button', { name: 'Ajouter un menu' }));
  });

  it('keeps the head as it is when a search finds nothing: the search field is there', () => {
    show({ isEmpty: true, isSearching: true, emptyAction: { ...add, label: 'Effacer' } });

    expect(buttons()).toEqual(['Ajouter un menu', 'Effacer']);
  });

  it('keeps the button of the page when the list could not be read', () => {
    show({ isError: true, isEmpty: true });

    expect(buttons()).toEqual(['Ajouter un menu', 'Réessayer']);
  });

  it('says that it is busy at once, and draws its skeleton only when the wait lasts', () => {
    vi.useFakeTimers();
    const { container } = show({ isLoading: true, isEmpty: true });

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(0);
    // No button comes and goes under the pointer while the list is on its way.
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });
});
