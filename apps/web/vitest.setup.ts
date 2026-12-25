/**
 * Vitest global setup — V0.7.
 *
 * Extends Vitest's `expect` with @testing-library/jest-dom matchers
 * (toBeInTheDocument, toHaveClass, toHaveAttribute, etc.) for component tests.
 */
import '@testing-library/jest-dom/vitest';
import type { RenderHookOptions, RenderOptions } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

/**
 * In Klasso a component is always inside the texts of a page, so it is in the tests too:
 * `render(<Thing />)` gives it the real French sentences. `renderInLocale` picks a language.
 */
vi.mock('@testing-library/react', async (original) => {
  const library = await original<typeof import('@testing-library/react')>();
  // One second by default: on a busy machine, what is late would be reported as missing.
  library.configure({ asyncUtilTimeout: 5_000 });
  const { insideFrench } = await import('./lib/test-utils/in-locale');
  return {
    ...library,
    render: (ui: ReactNode, options?: RenderOptions) =>
      library.render(ui, { ...options, wrapper: insideFrench(options?.wrapper) }),
    renderHook: (hook: (props: unknown) => unknown, options?: RenderHookOptions<unknown>) =>
      library.renderHook(hook, { ...options, wrapper: insideFrench(options?.wrapper) }),
  };
});

/**
 * The links and the router of the site need a mounted Next.js router. In a test a link is a
 * plain one, without the language in its address, and the router goes nowhere: it remembers
 * where it was sent. A test that wants something else writes its own `vi.mock` of the module.
 */
vi.mock('@/i18n/routing', () => import('./lib/api/__tests__/fake-navigation'));

/**
 * jsdom has the <dialog> element and its `open` attribute, but none of its methods. This adds
 * what `components/ui/use-modal-dialog.ts` asks of the browser. Moving and returning the focus
 * or handling Escape is not faked here: tests must see our own code do it.
 */
if (typeof HTMLDialogElement !== 'undefined' && !('showModal' in HTMLDialogElement.prototype)) {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      if (this.open || !this.isConnected) {
        throw new DOMException(
          'The dialog is already open or not in the page',
          'InvalidStateError',
        );
      }
      this.setAttribute('open', '');
    },
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.removeAttribute('open');
      setTimeout(() => this.dispatchEvent(new Event('close')), 0);
    },
  });
}

/** jsdom has no screen: no media query ever applies. */
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.assign(window, {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });
}

/** jsdom has no layout, so nothing to scroll: lists call this on their highlighted option. */
if (typeof Element !== 'undefined' && !('scrollIntoView' in Element.prototype)) {
  Object.assign(Element.prototype, { scrollIntoView() {} });
}
