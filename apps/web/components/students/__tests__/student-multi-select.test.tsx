import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { inLocale } from '@/lib/test-utils/in-locale';

import { StudentMultiSelect } from '../student-multi-select';

/** In pixels, as the classes of the list say: a line of text, its padding, the gap. */
const LINE = 28;
const GAP = 4;
/** What one step of the scale of Tailwind is worth. */
const STEP = 4;

const pupils = Array.from({ length: 25 }, (_, rank) => ({
  id: `s${rank}`,
  name: `Élève numéro ${rank + 1}`,
}));

describe('The list of pupils to choose from', () => {
  it('ends in the middle of a line when it is long, which shows that it goes on', () => {
    render(
      inLocale(
        <StudentMultiSelect students={pupils} value={[]} onChange={() => undefined} />,
        'fr',
      ),
    );
    const list = screen.getByRole('checkbox', { name: 'Élève numéro 1' }).closest('div')!;
    const height = Number(/max-h-(\d+)/.exec(list.className)?.[1]) * STEP;

    const shownOfTheLast = height % (LINE + GAP);

    expect(shownOfTheLast).toBeGreaterThanOrEqual(LINE / 2);
    expect(shownOfTheLast).toBeLessThan(LINE - STEP);
  });
});
