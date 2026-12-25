import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import tailwindConfig from '../../../tailwind.config';

describe('global styles', () => {
  const sheet = document.createElement('style');

  beforeAll(async () => {
    const source = readFileSync(resolve(__dirname, '../../../app/globals.css'), 'utf8');
    const { css } = await postcss([
      tailwindcss({ ...tailwindConfig, content: [{ raw: 'sr-only rounded-lg border' }] }),
    ]).process(source, { from: undefined });
    sheet.textContent = css;
    document.head.append(sheet);
  });

  afterAll(() => sheet.remove());

  it.each(['radio', 'file'])(
    'show the keyboard focus of a hidden %s input on its visible label',
    (type) => {
      render(
        <>
          <label>
            <input type={type} name="first" className="sr-only" /> Premier
          </label>
          <label>
            <input type={type} name="second" className="sr-only" /> Second
          </label>
        </>,
      );

      screen.getByLabelText('Premier').focus();

      expect(getComputedStyle(screen.getByText('Premier')).outlineStyle).toBe('solid');
      expect(getComputedStyle(screen.getByText('Second')).outlineStyle).toBe('none');
    },
  );

  it('start the heading of a column where its cells start', () => {
    render(
      <table>
        <thead>
          <tr className="text-start">
            <th>Élève</th>
          </tr>
        </thead>
      </table>,
    );

    expect(getComputedStyle(screen.getByText('Élève')).textAlign).toBe('start');
  });
});
