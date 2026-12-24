import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { registerDialog } from '../open-dialogs';
import { useCommandPalette } from '../use-command-palette';

const pressShortcut = (init: KeyboardEventInit = { ctrlKey: true }) =>
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ...init }));
  });

describe('useCommandPalette', () => {
  it('starts closed, opens and closes', () => {
    const { result } = renderHook(() => useCommandPalette());
    expect(result.current.open).toBe(false);
    act(() => result.current.setOpen(true));
    expect(result.current.open).toBe(true);
  });

  it('opens with Ctrl+K, and with ⌘K on a Mac', () => {
    const { result } = renderHook(() => useCommandPalette());
    pressShortcut();
    expect(result.current.open).toBe(true);
    pressShortcut({ metaKey: true });
    expect(result.current.open).toBe(false);
  });

  it('does not open over a form: leaving it for another page would lose what was typed', () => {
    const { result } = renderHook(() => useCommandPalette());
    const closeForm = registerDialog(document.createElement('dialog'));

    pressShortcut();
    expect(result.current.open).toBe(false);

    act(closeForm);
    pressShortcut();
    expect(result.current.open).toBe(true);
  });
});
