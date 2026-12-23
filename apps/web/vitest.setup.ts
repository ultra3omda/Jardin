/**
 * Vitest global setup — V0.7.
 *
 * Extends Vitest's `expect` with @testing-library/jest-dom matchers
 * (toBeInTheDocument, toHaveClass, toHaveAttribute, etc.) for component tests.
 */
import '@testing-library/jest-dom/vitest';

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
