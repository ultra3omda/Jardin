import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { saveFile } from '../save-file';

describe('Saving a file', () => {
  const release = vi.fn();
  let link: HTMLAnchorElement;

  beforeEach(() => {
    vi.useFakeTimers();
    release.mockClear();
    URL.createObjectURL = () => 'blob:file';
    URL.revokeObjectURL = release;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      link = this;
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('gives it the name it was asked', () => {
    saveFile(new Blob(['x']), 'Modèle - Parents.xlsx');

    expect(link.download).toBe('Modèle - Parents.xlsx');
    expect(link.href).toBe('blob:file');
  });

  it('leaves out of the name what Windows refuses', () => {
    saveFile(new Blob(['x']), 'Bulletin 1/2 : "Lina"?.pdf');

    expect(link.download).toBe('Bulletin 1-2 - -Lina--.pdf');
  });

  it('keeps the file until the browser has read it: Safari only starts after the click', () => {
    saveFile(new Blob(['x']), 'a.pdf');
    vi.advanceTimersByTime(1000);
    expect(release).not.toHaveBeenCalled();

    vi.runAllTimers();
    expect(release).toHaveBeenCalledWith('blob:file');
  });
});
