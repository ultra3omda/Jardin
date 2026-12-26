import { act, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button } from '@/components/ui/button';
import fr from '@/messages/fr/index';

import { ResourceListPage, WaitingList, type ResourceListPageProps } from '../resource-list-page';

const add = { label: 'Ajouter un menu', onClick: () => undefined };

const inFrench = (page: ReactElement) => (
  <NextIntlClientProvider locale="fr" messages={fr}>
    {page}
  </NextIntlClientProvider>
);

const page = (props: Partial<ResourceListPageProps>) => (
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
);

const show = (props: Partial<ResourceListPageProps>) => render(inFrench(page(props)));

const buttons = () => screen.queryAllByRole('button').map((button) => button.textContent);
const skeletonBars = (container: HTMLElement) =>
  container.querySelectorAll('[aria-hidden="true"]').length;

afterEach(() => vi.useRealTimers());

describe('A list page', () => {
  it('shows its rows under one head, with the button of the page', () => {
    show({});

    expect(screen.getByRole('heading', { level: 1, name: 'Menus' })).toBeVisible();
    expect(screen.getByText('Les menus')).toBeVisible();
    expect(buttons()).toEqual(['Ajouter un menu']);
  });

  it('keeps what its head holds when it is empty: a page may have put a filter there', () => {
    show({
      isEmpty: true,
      action: (
        <>
          <select aria-label="Année scolaire" />
          <Button>Ajouter un menu</Button>
        </>
      ),
    });

    expect(screen.getByRole('combobox', { name: 'Année scolaire' })).toBeVisible();
    expect(buttons()).toEqual(['Ajouter un menu', 'Ajouter un menu']);
  });

  it('keeps what its head holds while it loads, unless the page asks otherwise', () => {
    show({ isLoading: true, isEmpty: true });

    expect(buttons()).toEqual(['Ajouter un menu']);
  });

  it('keeps the button of the page when the list could not be read', () => {
    show({ isError: true, isEmpty: true, hidesActionWhenEmpty: true });

    expect(buttons()).toEqual(['Ajouter un menu', 'Réessayer']);
  });
});

describe('A list page whose head only holds the button that fills it', () => {
  it('shows one button when it is empty: that one, under its title and sentence', () => {
    show({ isEmpty: true, hidesActionWhenEmpty: true });

    const empty = screen.getByRole('status', { name: 'Aucun menu' });
    expect(empty).toHaveTextContent('Les menus de la semaine apparaîtront ici.');
    expect(buttons()).toEqual(['Ajouter un menu']);
    expect(empty).toContainElement(screen.getByRole('button', { name: 'Ajouter un menu' }));
  });

  it('waits for the list before it shows a button, so that none goes away under the pointer', () => {
    show({ isLoading: true, isEmpty: true, hidesActionWhenEmpty: true });

    expect(buttons()).toEqual([]);
  });

  it('keeps its head when a search finds nothing: the search field is there', () => {
    show({
      isEmpty: true,
      isSearching: true,
      hidesActionWhenEmpty: true,
      emptyAction: { ...add, label: 'Effacer' },
    });

    expect(buttons()).toEqual(['Ajouter un menu', 'Effacer']);
  });

  it('shows its button in the head once it has rows', () => {
    show({ hidesActionWhenEmpty: true });

    expect(buttons()).toEqual(['Ajouter un menu']);
  });
});

describe('The wait for a list', () => {
  it('says that it is busy at once, and draws its skeleton only when the wait lasts', () => {
    vi.useFakeTimers();
    const { container } = show({ isLoading: true, isEmpty: true });

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(skeletonBars(container)).toBe(0);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(skeletonBars(container)).toBeGreaterThan(0);
  });

  it('shows no skeleton at all for a quick answer', () => {
    vi.useFakeTimers();
    const { container, rerender } = show({ isLoading: true });

    act(() => {
      vi.advanceTimersByTime(100);
    });
    rerender(inFrench(page({ isLoading: false })));
    expect(screen.getByText('Les menus')).toBeVisible();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(skeletonBars(container)).toBe(0);
  });

  it('keeps a skeleton that has appeared for 300 ms, or it would only flash', () => {
    vi.useFakeTimers();
    const { container, rerender } = show({ isLoading: true });

    // The skeleton appears after 150 ms; the answer comes 50 ms later.
    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender(inFrench(page({ isLoading: false })));
    expect(skeletonBars(container)).toBeGreaterThan(0);
    expect(screen.queryByText('Les menus')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(skeletonBars(container)).toBeGreaterThan(0);

    // 300 ms after it appeared, the rows take its place.
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(skeletonBars(container)).toBe(0);
    expect(screen.getByText('Les menus')).toBeVisible();
  });

  it('holds the same minimum around any content that waits, outside a list page', () => {
    vi.useFakeTimers();
    const waited = (isLoading: boolean) =>
      inFrench(
        <WaitingList isLoading={isLoading} cols={3} rows={4}>
          <p>Les repas</p>
        </WaitingList>,
      );
    const { container, rerender } = render(waited(true));
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Les repas')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    rerender(waited(false));
    expect(skeletonBars(container)).toBeGreaterThan(0);

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(skeletonBars(container)).toBe(0);
    expect(screen.getByText('Les repas')).toBeVisible();
  });
});
