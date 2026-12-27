import { DEFAULT_BRAND } from '@ecole-saas/shared';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LOCALES, MESSAGES, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { LookPreview } from './look-preview';

const T = MESSAGES.fr.onboarding;
const BLACK = '0 0% 0%';

function show(primaryColor: string, secondaryColor = DEFAULT_BRAND.secondaryColor) {
  const { container } = renderInLocale(
    <LookPreview
      before={DEFAULT_BRAND}
      primaryColor={primaryColor}
      secondaryColor={secondaryColor}
    />,
    'fr',
  );
  const sample = container.querySelector<HTMLElement>('[aria-hidden="true"]')!;
  return { sample, painted: (name: string) => sample.style.getPropertyValue(name) };
}

afterEach(cleanup);

describe('the preview of the colours of a school', () => {
  it('shows a real button, a real link and a real counter, which nobody can press', () => {
    const { sample } = show('#7a30ff');

    const buttons = sample.querySelectorAll('button');
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button).toHaveAttribute('type', 'button');
      expect(button).toHaveAttribute('tabindex', '-1');
    }
    expect(sample).toHaveTextContent(T.previewLink);
    // Hidden from the keyboard and from screen readers: it is a picture of the pages.
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('paints them in the chosen colour, and the rest of the page keeps its own', () => {
    const { painted } = show('#7a30ff');

    expect(painted('--primary')).toMatch(/^\d+(\.\d+)? \d+(\.\d+)?% \d+(\.\d+)?%$/);
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('');
  });

  it('says that a pale colour gets darker text, and shows it', () => {
    const { painted } = show('#ffd84d');

    expect(painted('--primary-foreground')).toBe(BLACK);
    expect(painted('--primary-text')).not.toBe(painted('--primary'));
    expect(screen.getByRole('status')).toHaveTextContent(T.paleColour);
  });

  it('says nothing of a colour that is read as it is', () => {
    show('#4f46e5');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps the colour before while another one is being typed', () => {
    const { painted } = show('#ffd8');

    expect(painted('--primary')).toBe('');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it.each(LOCALES)('says it in the language of the page (%s)', (locale) => {
    renderInLocale(
      <LookPreview
        before={DEFAULT_BRAND}
        primaryColor="#ffd84d"
        secondaryColor={DEFAULT_BRAND.secondaryColor}
      />,
      locale,
    );
    expect(screen.getByRole('status')).toHaveTextContent(MESSAGES[locale].onboarding.paleColour);
  });
});
