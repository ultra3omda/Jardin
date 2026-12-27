import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { ROOMS, roomAt } from '../rooms';
import { SchoolRooms } from '../school-rooms';

const marks = () => screen.getAllByRole('tab');
const chosen = () => marks().filter((mark) => mark.getAttribute('aria-selected') === 'true');
const told = () => within(screen.getByRole('tabpanel'));

describe('the school at the top of the public site', () => {
  it.each(LOCALES)('names each room, and tells what the first one does (%s)', (locale) => {
    renderInLocale(<SchoolRooms />, locale);
    const { modules, hero } = MESSAGES[locale].landing;

    expect(marks().map((mark) => mark.textContent)).toEqual(
      ROOMS.map(({ module }) => modules.items[module].name),
    );
    expect(told().getByText(modules.items.attendance.description)).toBeVisible();
    expect(screen.getByRole('img', { name: hero.rooms.picture })).toBeInTheDocument();
  });

  it('tells about the room that is touched', () => {
    renderInLocale(<SchoolRooms />, 'fr');

    fireEvent.click(screen.getByRole('tab', { name: 'Cantine' }));

    expect(chosen()).toEqual([screen.getByRole('tab', { name: 'Cantine' })]);
    expect(told().getByText(MESSAGES.fr.landing.modules.items.canteen.description)).toBeVisible();
    expect(screen.getByRole('tabpanel', { name: 'Cantine' })).toBeInTheDocument();
  });

  it('answers a finger on the room itself, and brings what it says on the screen', () => {
    const bringIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    renderInLocale(<SchoolRooms />, 'fr');
    const picture = screen.getByRole('img');
    vi.spyOn(picture, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 400));

    // The children at their lunch, on the upright picture of a phone.
    fireEvent.click(picture, { clientX: 250, clientY: 210 });

    expect(chosen()).toEqual([screen.getByRole('tab', { name: 'Cantine' })]);
    expect(bringIntoView.mock.contexts).toEqual([screen.getByRole('tabpanel')]);
  });

  it.each([
    ['the pupils of the classroom', [49, 40], 'attendance'],
    ['the desk of the direction', [76, 40], 'finance'],
    ['the children of the nursery on their carpet', [27, 72], 'journal'],
    ['the parents at the door', [47, 75], 'parents'],
    ['the bed of the infirmary', [65, 68], 'health'],
    ['the table of the canteen', [83, 64], 'canteen'],
    ['the wheels of the bus', [80, 90], 'transport'],
  ] as const)('knows whose room %s is', (_, place, module) => {
    expect(ROOMS[roomAt(place, 'wide', 1600 / 905)]?.module).toBe(module);
  });

  it('is one stop of the Tab key, then the arrows go from room to room', () => {
    renderInLocale(<SchoolRooms />, 'fr');
    expect(marks().filter((mark) => mark.tabIndex === 0)).toEqual(chosen());

    fireEvent.keyDown(marks()[0], { key: 'ArrowLeft' });

    expect(chosen()).toEqual([marks()[ROOMS.length - 1]]);
    expect(chosen()[0]).toHaveFocus();
  });

  it('keeps the picture and its marks on the same side in Arabic', () => {
    renderInLocale(<SchoolRooms />, 'ar');

    expect(screen.getByRole('tablist').closest('[dir]')).toHaveAttribute('dir', 'ltr');
  });

  it('leaves room for a finger between two marks of the phone', () => {
    // The picture of a phone: 288 pixels wide on the smallest one, and a mark takes 44.
    const [width, height, finger] = [288, 360, 44];
    for (const [index, { tall }] of ROOMS.entries()) {
      for (const other of ROOMS.slice(index + 1)) {
        const apart = Math.max(
          (Math.abs(tall[0] - other.tall[0]) / 100) * width,
          (Math.abs(tall[1] - other.tall[1]) / 100) * height,
        );
        expect(apart).toBeGreaterThanOrEqual(finger);
      }
    }
  });
});
