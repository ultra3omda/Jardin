import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { leaveOnceAgreed, NOTHING_UNSAVED, useUnsavedWork } from '@/lib/ui/unsaved-work';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

/** What the browser does when the tab is about to be closed. */
function closeTab() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return { isHeldBack: event.defaultPrevented };
}

const open = (isDirty: boolean) =>
  renderHook((props: { isDirty: boolean }) => useUnsavedChanges(props.isDirty), {
    initialProps: { isDirty },
  });

afterEach(() => useUnsavedWork.setState(NOTHING_UNSAVED));

describe('What is not saved', () => {
  it('holds the tab back only while there is something to lose', () => {
    const form = open(false);
    expect(closeTab()).toEqual({ isHeldBack: false });

    form.rerender({ isDirty: true });
    expect(closeTab()).toEqual({ isHeldBack: true });

    form.unmount();
    expect(closeTab()).toEqual({ isHeldBack: false });
  });

  it('makes whoever leads elsewhere wait for the answer of the person', () => {
    const go = vi.fn();
    const [first, second] = [open(true), open(true)];

    // One of the two rows is saved: the other still has something to lose.
    first.rerender({ isDirty: false });
    act(() => leaveOnceAgreed(go));
    expect(go).not.toHaveBeenCalled();
    expect(useUnsavedWork.getState().asked).toBe(go);

    second.unmount();
    act(() => leaveOnceAgreed(go));
    expect(go).toHaveBeenCalledOnce();
  });
});
