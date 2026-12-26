import { screen, within } from '@testing-library/react';
import { USUAL_MEALS, USUAL_NAPS, type UsualMeal, type UsualNap } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { ChildMood } from '@/lib/api/journal';

import { DayThread, type DayOfChild } from '../day-thread';

const NOTHING: DayOfChild = {
  studentName: 'Lina Bouzid',
  date: '2026-10-15',
  meals: null,
  nap: null,
  mood: null,
  bathroom: null,
  activitiesNote: null,
  generalNote: null,
  photoUrl: null,
};

const open = (told: Partial<DayOfChild>, locale: 'fr' | 'ar' = 'fr') =>
  renderScreen(<DayThread entry={{ ...NOTHING, ...told }} />, locale);

const station = (kind: string) => {
  const found = document.querySelector<HTMLElement>(`[data-station="${kind}"]`);
  if (!found) throw new Error(`The thread has no station « ${kind} »`);
  return found;
};
const stations = () =>
  Array.from(document.querySelectorAll('[data-station]'), (one) =>
    one.getAttribute('data-station'),
  );
const filledOf = (gauge: HTMLElement) => gauge.querySelectorAll('[data-filled="true"]').length;

/** An emoji changes from a phone to the next: none is used as an icon. */
const EMOJI = /\p{Extended_Pictographic}/u;

describe('The thread of the day', () => {
  it('tells the day from top to bottom, as it happened', () => {
    open({
      photoUrl: 'https://assets.example.test/journal/photo.jpg',
      generalNote: 'Belle journée.',
      bathroom: '2 fois',
      mood: 'HAPPY',
      nap: '1 h',
      meals: 'Tout mangé',
      activitiesNote: 'Peinture au doigt',
    });

    expect(screen.getByRole('list', { name: 'Fil du jour' })).toBeInTheDocument();
    expect(stations()).toEqual(['activities', 'meals', 'nap', 'mood', 'bathroom', 'note', 'photo']);
  });

  it('opens on whether the child was there, when the page knows it', () => {
    renderScreen(<DayThread entry={{ ...NOTHING, meals: 'Un peu' }} presence="ABSENT" />);

    expect(stations()).toEqual(['presence', 'meals']);
    const presence = within(station('presence')).getByText('Absent').closest('[data-status]');
    expect(presence).toHaveAttribute('data-status', 'negative');
  });

  it('shows nothing for what nobody wrote', () => {
    open({ bathroom: '2 fois' });

    expect(stations()).toEqual(['bathroom']);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('is not there at all for a day with nothing written', () => {
    open({});

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});

describe('A meal', () => {
  it.each<[UsualMeal, number, string]>([
    ['Tout mangé', 4, 'A tout mangé'],
    ['La moitié', 2, 'A mangé la moitié'],
    ['Un peu', 1, 'A mangé un peu'],
    ["N'a pas mangé", 0, "N'a pas mangé"],
  ])('« %s » fills %i segments out of four, under a whole sentence', (meal, filled, sentence) => {
    open({ meals: meal });

    const gauge = within(station('meals')).getByRole('img', { name: `Repas : ${filled} sur 4` });
    expect(gauge.children).toHaveLength(4);
    expect(filledOf(gauge)).toBe(filled);
    expect(station('meals')).toHaveTextContent(sentence);
  });

  it('has a gauge for every usual answer', () => {
    for (const meal of USUAL_MEALS) {
      const { unmount } = open({ meals: meal });
      expect(within(station('meals')).getByRole('img')).toBeInTheDocument();
      unmount();
    }
  });

  it('is shown as it was typed, without a gauge, when it is not a usual answer', () => {
    open({ meals: 'Deux bols de couscous' });

    expect(station('meals')).toHaveTextContent('Deux bols de couscous');
    expect(within(station('meals')).queryByRole('img')).not.toBeInTheDocument();
  });

  it('is a quantity and never an alarm: only « has not eaten » is to watch', () => {
    open({ meals: "N'a pas mangé" });

    const said = within(station('meals')).getByText("N'a pas mangé").closest('[data-status]');
    expect(said).toHaveAttribute('data-status', 'caution');
    expect(station('meals').innerHTML).not.toMatch(/negative|destructive/);
  });

  it.each(['Tout mangé', 'La moitié', 'Un peu'] as const)('« %s » takes no colour', (meal) => {
    open({ meals: meal });

    expect(station('meals').querySelector('[data-status]')).toBeNull();
  });
});

describe('A nap', () => {
  it.each<[UsualNap, number, string]>([
    ["N'a pas dormi", 0, "N'a pas dormi"],
    ['30 min', 1, 'A dormi 30 min'],
    ['1 h', 2, 'A dormi 1 h'],
    ['1 h 30', 3, 'A dormi 1 h 30'],
    ['2 h', 4, 'A dormi 2 h'],
    ['Plus de 2 h', 5, 'A dormi plus de 2 h'],
  ])('« %s » draws a bar of %i half hours out of five', (nap, halfHours, sentence) => {
    open({ nap });

    const bar = within(station('nap')).getByRole('img', { name: `Durée de la sieste : ${nap}` });
    expect(bar).toHaveAttribute('data-half-hours', String(halfHours));
    expect(station('nap')).toHaveTextContent(sentence);
  });

  it('has a bar for every usual answer', () => {
    for (const nap of USUAL_NAPS) {
      const { unmount } = open({ nap });
      expect(within(station('nap')).getByRole('img')).toBeInTheDocument();
      unmount();
    }
  });

  it('is shown as it was typed, without a bar, when it is not a usual answer', () => {
    open({ nap: 'Vingt minutes dans la poussette' });

    expect(station('nap')).toHaveTextContent('Vingt minutes dans la poussette');
    expect(within(station('nap')).queryByRole('img')).not.toBeInTheDocument();
  });

  it('is never a judgement: a child who did not sleep is not in red', () => {
    open({ nap: "N'a pas dormi" });

    expect(station('nap').querySelector('[data-status]')).toBeNull();
    expect(station('nap').innerHTML).not.toMatch(/negative|destructive|caution/);
  });
});

describe('The mood', () => {
  it('is left out when it is one this version of the site does not know', () => {
    open({ mood: 'DREAMY' as never });

    expect(stations()).not.toContain('mood');
  });

  it.each<[ChildMood, string]>([
    ['HAPPY', 'Joyeux'],
    ['CALM', 'Calme'],
    ['TIRED', 'Fatigué'],
    ['UPSET', 'Contrarié'],
    ['SICK', 'Souffrant'],
  ])('%s is a drawn face and the word « %s », not an emoji', (mood, word) => {
    open({ mood });

    expect(within(station('mood')).getByText(word)).toBeInTheDocument();
    expect(station('mood').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(station('mood').textContent).not.toMatch(EMOJI);
  });

  it.each<[ChildMood, string]>([
    ['UPSET', 'caution'],
    ['SICK', 'negative'],
  ])('%s is told by a shape and a colour as well', (mood, meaning) => {
    open({ mood });

    expect(station('mood').querySelector('[data-status]')).toHaveAttribute('data-status', meaning);
  });

  it.each<ChildMood>(['HAPPY', 'CALM', 'TIRED'])('%s takes no colour', (mood) => {
    open({ mood });

    expect(station('mood').querySelector('[data-status]')).toBeNull();
  });
});

describe('What the team wrote', () => {
  it('is read under the name of each station', () => {
    open({
      bathroom: '2 fois',
      activitiesNote: 'Peinture au doigt',
      generalNote: 'Belle journée.',
    });

    expect(station('activities')).toHaveTextContent(/^Activités\s*Peinture au doigt$/);
    expect(station('bathroom')).toHaveTextContent(/^Propreté\s*2 fois$/);
    expect(station('note')).toHaveTextContent(/^Mot de l'équipe\s*Belle journée\.$/);
  });

  it('shows the photo of the day, which opens on its own', () => {
    const photoUrl = 'https://assets.example.test/journal/photo.jpg';
    open({ photoUrl });

    const photo = within(station('photo')).getByRole('img', {
      name: 'Photo du jour : Lina Bouzid, jeudi 15 octobre 2026',
    });
    expect(photo).toHaveAttribute('src', photoUrl);
    expect(photo.closest('a')).toHaveAttribute('href', photoUrl);
  });

  it('has no station for a photo that has no public address', () => {
    open({ photoUrl: 'r2://assets/journal/photo.jpg', meals: 'Un peu' });

    expect(stations()).toEqual(['meals']);
  });
});

describe('In Arabic', () => {
  it('draws its line on the side where the reading starts', () => {
    open({ meals: 'La moitié', nap: '1 h' }, 'ar');

    const line = station('meals').querySelector('[data-line]');
    expect(line).toHaveClass('start-5');
    expect(line?.className).not.toMatch(/\b(left|right)-/);
    expect(station('meals')).toHaveTextContent('أكل نصف الوجبة');
  });
});
