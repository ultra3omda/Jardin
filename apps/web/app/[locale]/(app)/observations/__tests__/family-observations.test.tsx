import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { Observation } from '@/lib/api/observations';
import type { AuthTenant } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import ObservationsPage from '../page';

const PHOTO = 'https://assets.example.test/observations/t1/1.jpg';
const FILM = 'https://assets.example.test/observations/t1/2.mp4';

const COLOURS: Observation = {
  id: 'o1',
  studentId: 's1',
  studentName: 'Maryam Ben Ali',
  authorId: 'teacher',
  authorName: 'Leila Mansour',
  category: 'COGNITIF',
  title: 'Reconnaît les couleurs',
  content: 'Nomme le rouge, le bleu et le jaune.',
  observedAt: '2026-10-14T09:00:00.000Z',
  visibleToParent: true,
  batchId: null,
  media: [
    { id: 'm1', kind: 'PHOTO', url: PHOTO },
    { id: 'm2', kind: 'VIDEO', url: FILM },
    { id: 'm3', kind: 'PHOTO', url: 'javascript:alert(1)' },
  ],
  canChange: false,
};

beforeEach(() => {
  useAuthStore.setState({ tenant: { timezone: 'Africa/Tunis' } as AuthTenant });
  signIn('PARENT');
});
afterEach(closeSchool);

describe('The observations a parent reads', () => {
  it('are those shared about their children, with photos and films, and nothing to write', async () => {
    const requested = fakeSchoolApi({
      '/api/observations/feed': () => ({ items: [COLOURS], total: 1 }),
    });
    renderScreen(<ObservationsPage />);

    const card = within(await screen.findByRole('article', { name: 'Reconnaît les couleurs' }));
    expect(card.getByText('Maryam Ben Ali')).toBeTruthy();
    // A domain is a word beside a line icon, on a sunken background: not a colour.
    expect(card.getByText('Cognitif')).toHaveClass('bg-sunken', 'text-muted-foreground');
    expect(card.getByText('Cognitif').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(card.getByText('Nomme le rouge, le bleu et le jaune.')).toBeTruthy();
    expect(card.getByText(/14 octobre 2026.*10:00.*Leila Mansour/)).toBeTruthy();
    expect(card.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      PHOTO,
      FILM,
    ]);
    expect(card.queryByText('Visible par les parents')).toBeNull();
    expect(screen.queryAllByRole('button')).toEqual([]);
    // The classes and the pupils of the school are not for them.
    expect(requested).toHaveLength(1);
  });

  it('come by pages', async () => {
    const requested = fakeSchoolApi({
      '/api/observations/feed': () => ({ items: [COLOURS], total: 30 }),
    });
    renderScreen(<ObservationsPage />);
    expect(await screen.findByText('30 observations')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await waitFor(() => expect(requested.at(-1)).toMatch(/[?&]page=2(&|$)/));
  });

  it('say when there is none yet, and when they could not be loaded', async () => {
    let isDown = true;
    fakeSchoolApi({
      '/api/observations/feed': () => (isDown ? refuse(503) : { items: [], total: 0 }),
    });
    renderScreen(<ObservationsPage />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Impossible de charger les observations.',
    );

    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Aucune observation')).toBeTruthy();
  });
});
