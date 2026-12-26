import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Illustration } from '@/components/ui/illustration';

afterEach(cleanup);

describe('A picture of Klasso', () => {
  it('is skipped by a screen reader when it only decorates the text beside it', () => {
    const { container } = render(<Illustration name="aucun-message" width={160} />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('is named when it says something the text does not', () => {
    render(<Illustration name="scene-classe" width={600} alt="Une classe" />);

    expect(screen.getByRole('img', { name: 'Une classe' })).toBeInTheDocument();
  });

  it('keeps its place before it arrives, at the shape of the drawing', () => {
    const { container } = render(<Illustration name="activite-art" width={160} />);

    const picture = container.querySelector('img');
    expect(picture).toHaveAttribute('width', '160');
    expect(picture).toHaveAttribute('height', '91');
  });

  it('waits to be near the screen, unless the page opens on it', () => {
    const { container, rerender } = render(<Illustration name="aucun-message" width={160} />);
    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');

    rerender(<Illustration name="aucun-message" width={160} isEager />);
    expect(container.querySelector('img')).toHaveAttribute('loading', 'eager');
  });

  it('lets the browser choose the file its screen needs', () => {
    const { container } = render(<Illustration name="aucun-message" width={160} />);

    const picture = container.querySelector('img');
    expect(picture).toHaveAttribute('sizes', '160px');
    expect(picture?.getAttribute('srcset')).toContain('aucun-message-640.webp 640w');
  });
});
