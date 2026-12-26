import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Illustration } from '../illustration';
import { ILLUSTRATION_NAMES } from '../illustration-names';

const FOLDER = resolve(__dirname, '../../../public/illustrations');
const picture = () => screen.getByRole('presentation', { hidden: true });

describe('The names of the pictures', () => {
  const files = readdirSync(FOLDER);

  it('are those of the folder, each at its two sizes', () => {
    const small = files.filter((file) => !file.includes('@2x')).map((file) => file.slice(0, -5));

    expect([...ILLUSTRATION_NAMES].sort()).toEqual(small.sort());
    expect(files.filter((file) => file.includes('@2x')).sort()).toEqual(
      small.map((name) => `${name}@2x.webp`).sort(),
    );
  });
});

describe('Illustration', () => {
  it('gives the browser both sizes of the file, and lets it wait until the picture is near', () => {
    render(<Illustration name="aucun-message" size={120} />);

    expect(picture()).toHaveAttribute('src', '/illustrations/aucun-message.webp');
    expect(picture()).toHaveAttribute(
      'srcset',
      '/illustrations/aucun-message.webp 1x, /illustrations/aucun-message@2x.webp 2x',
    );
    expect(picture()).toHaveAttribute('loading', 'lazy');
    expect(picture()).toHaveAttribute('decoding', 'async');
  });

  it.each([
    ['aucun-message', 120, 120],
    ['entree-portail', 160, 160],
    ['accueil-journee', 320, 400],
    ['entree-portail-haut', 320, 400],
    ['activite-art', 320, 180],
    ['scene-classe', 480, 320],
  ] as const)('keeps the room of %s before it arrives: %d by %d', (name, width, height) => {
    render(<Illustration name={name} size={width} />);

    expect(picture()).toHaveAttribute('width', String(width));
    expect(picture()).toHaveAttribute('height', String(height));
  });

  it('decorates unless it is given words', () => {
    const { unmount } = render(<Illustration name="tout-est-lu" size={120} />);
    expect(picture()).toHaveAttribute('alt', '');
    unmount();

    render(<Illustration name="tout-est-lu" size={120} alt="Un cahier refermé" />);
    expect(screen.getByRole('img', { name: 'Un cahier refermé' })).toBeInTheDocument();
  });

  it('is never turned over in Arabic', () => {
    render(
      <div dir="rtl">
        <Illustration name="scene-famille" size={480} className="mx-auto" />
      </div>,
    );

    expect(picture().className).not.toMatch(/rtl:|scale-x|rotate/);
    expect(picture()).toHaveClass('mx-auto');
  });
});
