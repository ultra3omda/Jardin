import { describe, expect, it } from 'vitest';

import { tabAfterKey } from '../tab-keys';

const from = (index: number, isRightToLeft = false) => ({ index, count: 4, isRightToLeft });

describe('tabAfterKey', () => {
  it('goes to the neighbours, and turns round at both ends', () => {
    expect(tabAfterKey('ArrowRight', from(1))).toBe(2);
    expect(tabAfterKey('ArrowRight', from(3))).toBe(0);
    expect(tabAfterKey('ArrowLeft', from(0))).toBe(3);
  });

  it('follows the side of the arrow when the page runs from right to left', () => {
    expect(tabAfterKey('ArrowRight', from(1, true))).toBe(0);
    expect(tabAfterKey('ArrowLeft', from(1, true))).toBe(2);
  });

  it('goes to the first and the last', () => {
    expect(tabAfterKey('Home', from(2))).toBe(0);
    expect(tabAfterKey('End', from(2))).toBe(3);
  });

  it('leaves every other key to the page', () => {
    expect(tabAfterKey('Tab', from(1))).toBeNull();
    expect(tabAfterKey('toString', from(1))).toBeNull();
  });
});
