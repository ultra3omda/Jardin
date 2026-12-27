import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DOMAIN_LOOKS } from '@/lib/nav/domain-looks';

import { PictoArch } from '../arch';
import { DRAWINGS, type PictoName } from '../drawings';
import { Picto } from '../picto';

const NAMES = Object.keys(DRAWINGS) as PictoName[];

describe('the signs of Klasso', () => {
  it.each(NAMES)('« %s » is drawn whole, and only for the eyes', (name) => {
    const { container } = render(<Picto name={name} />);
    const sign = container.querySelector('svg');

    expect(sign).toHaveAttribute('aria-hidden', 'true');
    expect(sign?.children).toHaveLength(DRAWINGS[name].length);
    for (const shape of sign?.children ?? []) {
      // Each shape has a colour of the system, as a ground or as a stroke.
      expect(shape.getAttribute('class')).toMatch(/(^| )(fill|stroke)-picto-[a-z]+$/);
      expect(shape.getAttribute('d')).toMatch(/^m/i);
    }
  });

  it('are all different, so that each subject is found by its picture', () => {
    const drawn = NAMES.map((name) => JSON.stringify(DRAWINGS[name]));
    expect(new Set(drawn).size).toBe(NAMES.length);
  });

  it('are in several colours: a sign of one colour would be read as a button', () => {
    for (const name of NAMES) {
      const colours = new Set(DRAWINGS[name].map(([colour]) => colour));
      expect(colours.size, name).toBeGreaterThan(1);
    }
  });

  it('give each domain of the menu a sign that no other has', () => {
    const signs = Object.values(DOMAIN_LOOKS).map(({ picto }) => picto);
    expect(new Set(signs).size).toBe(signs.length);
  });
});

it('stands in a door, on the tint of its subject', () => {
  const { container } = render(<PictoArch picto="coins" tint="bg-category-amber-soft" />);
  const door = container.firstElementChild;

  expect(door).toHaveClass('bg-category-amber-soft', 'h-12', 'w-11');
  expect(door?.querySelector('svg')).toHaveClass('h-7', 'w-7');
});
