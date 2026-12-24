import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeApi, jsonAnswer, sessionOf } from '@/lib/auth/__tests__/fake-api';
import { hardNavigate } from '@/lib/auth/navigation';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { listenToMessages } from '../live-messages';

vi.mock('@/lib/auth/navigation', () => ({ hardNavigate: vi.fn() }));

type Handler = (...args: unknown[]) => void;
interface Options {
  auth: (send: (credentials: { token: string | null }) => void) => void;
}

/**
 * Stands for a Socket.IO connection. As the real one, it comes back by itself
 * when the network fails (`active`), and never after the server hung up on it
 * or refused it.
 */
class FakeSocket {
  active = true;
  tokens: Array<string | null> = [];
  private handlers = new Map<string, Handler>();

  constructor(private readonly options: Options) {
    this.connect();
  }
  on(event: string, handler: Handler) {
    this.handlers.set(event, handler);
    return this;
  }
  off() {
    this.handlers.clear();
    return this;
  }
  connect() {
    this.active = true;
    this.options.auth(({ token }) => this.tokens.push(token));
    return this;
  }
  disconnect() {
    this.active = false;
    this.emit('disconnect', 'io client disconnect');
    return this;
  }
  emit(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.(...args);
  }
  hungUpOn() {
    this.active = false;
    this.emit('disconnect', 'io server disconnect');
  }
  refused() {
    this.active = false;
    this.emit('connect_error', new Error('CONNECTION_REFUSED'));
  }
}

const sockets: FakeSocket[] = [];
vi.mock('socket.io-client', () => ({
  io: (_url: string, options: Options) => {
    const socket = new FakeSocket(options);
    sockets.push(socket);
    return socket;
  },
}));

const auth = () => useAuthStore.getState();
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const handlers = { onMessage: vi.fn(), onRead: vi.fn(), onConnect: vi.fn() };
let stop = (): void => undefined;

function openPage(): { socket: FakeSocket; api: ReturnType<typeof fakeApi> } {
  const api = fakeApi();
  auth().setSession(sessionOf('first'));
  stop = listenToMessages(handlers);
  return { socket: sockets[0]!, api };
}

const renewals = (api: ReturnType<typeof fakeApi>) => api.to('/api/auth/refresh').length;

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(hardNavigate).mockReset();
  sockets.length = 0;
  Object.values(handlers).forEach((handler) => handler.mockReset());
});

afterEach(() => {
  stop();
  auth().clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('listening to the conversations', () => {
  it('passes on what happens', () => {
    const { socket } = openPage();
    const message = { id: 'm1', body: 'Bonjour' };

    socket.emit('connect');
    socket.emit('message:new', { conversationId: 'c1', message });
    socket.emit('message:read', { conversationId: 'c1', readerId: 'parent' });

    expect(handlers.onConnect).toHaveBeenCalledOnce();
    expect(handlers.onMessage).toHaveBeenCalledWith({ conversationId: 'c1', message });
    expect(handlers.onRead).toHaveBeenCalledWith({ conversationId: 'c1', readerId: 'parent' });
  });

  it('comes back with a new token when the server hangs up', async () => {
    const { socket, api } = openPage();

    socket.hungUpOn();
    await wait(1_000);

    expect(renewals(api)).toBe(1);
    expect(socket.tokens).toEqual(['first', 'fresh']);
  });

  it('uses the token renewed meanwhile instead of asking for another', async () => {
    const { socket, api } = openPage();
    auth().setRenewedSession(sessionOf('second'));

    socket.hungUpOn();
    await wait(1_000);

    expect(renewals(api)).toBe(0);
    expect(socket.tokens).toEqual(['first', 'second']);
  });

  it('waits longer and longer while the server refuses, then starts over', async () => {
    const { socket } = openPage();
    const tries = () => socket.tokens.length;

    socket.refused();
    await wait(1_000);
    expect(tries()).toBe(2);
    socket.refused();
    await wait(1_000);
    expect(tries()).toBe(2);
    await wait(1_000);
    expect(tries()).toBe(3);

    socket.emit('connect');
    socket.hungUpOn();
    await wait(1_000);
    expect(tries()).toBe(4);
  });

  it('tries again later when the session cannot be renewed for now', async () => {
    const { socket, api } = openPage();
    api.refresh = async () => jsonAnswer(503);

    socket.hungUpOn();
    await wait(1_000);
    expect(socket.tokens).toEqual(['first']);
    api.refresh = async () => jsonAnswer(200, sessionOf('fresh'));
    await wait(2_000);

    expect(socket.tokens).toEqual(['first', 'fresh']);
  });

  it('gives up when the session is over', async () => {
    const { socket, api } = openPage();
    api.refresh = async () => jsonAnswer(401);

    socket.hungUpOn();
    await wait(120_000);

    expect(renewals(api)).toBe(1);
    expect(socket.tokens).toEqual(['first']);
    expect(hardNavigate).toHaveBeenCalledOnce();
  });

  it('leaves the failures of the network to Socket.IO', async () => {
    const { socket, api } = openPage();

    socket.emit('disconnect', 'transport close');
    socket.emit('connect_error', new Error('xhr poll error'));
    await wait(120_000);

    expect(renewals(api)).toBe(0);
    expect(socket.tokens).toEqual(['first']);
  });

  it('does not open a session again after signing out', async () => {
    const { socket, api } = openPage();

    auth().clear();
    socket.hungUpOn();
    await wait(120_000);

    expect(renewals(api)).toBe(0);
    expect(socket.tokens).toEqual(['first']);
  });

  it('stays closed once the page is left, even in the middle of a renewal', async () => {
    const { socket, api } = openPage();
    let answer = (_: Response): void => undefined;
    api.refresh = () => new Promise((resolve) => (answer = resolve));
    socket.hungUpOn();
    await wait(1_000);

    stop();
    answer(jsonAnswer(200, sessionOf('fresh')));
    await wait(120_000);
    socket.emit('message:new', {});

    expect(socket.tokens).toEqual(['first']);
    expect(handlers.onMessage).not.toHaveBeenCalled();
  });
});
