import { describe, expect, it, vi } from 'vitest';

import { LiveConnectionsService } from './live-connections.service';

describe('LiveConnectionsService', () => {
  it('hangs up on every connection of an account, and on no other', () => {
    const live = new LiveConnectionsService();
    const [phone, desktop, somebodyElse] = [vi.fn(), vi.fn(), vi.fn()];
    live.add('parent', phone);
    live.add('parent', desktop);
    live.add('teacher', somebodyElse);

    live.hangUpOn('parent');

    expect(phone).toHaveBeenCalledOnce();
    expect(desktop).toHaveBeenCalledOnce();
    expect(somebodyElse).not.toHaveBeenCalled();
  });

  it('forgets a connection that is over', () => {
    const live = new LiveConnectionsService();
    const [over, current] = [vi.fn(), vi.fn()];
    const forget = live.add('parent', over);
    forget();
    live.add('parent', current);
    forget();

    live.hangUpOn('parent');

    expect(over).not.toHaveBeenCalled();
    expect(current).toHaveBeenCalledOnce();
  });

  it('lets a connection forget itself while it is being hung up on', () => {
    const live = new LiveConnectionsService();
    const second = vi.fn();
    const forgetFirst = live.add('parent', () => forgetFirst());
    live.add('parent', second);

    live.hangUpOn('parent');

    expect(second).toHaveBeenCalledOnce();
  });
});
