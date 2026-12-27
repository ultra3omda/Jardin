/**
 * Renders a component for a test and finds things the way a user or a screen
 * reader does: by visible text, by role and by accessible name. When a test ends,
 * what it leaves on the screen has to be readable, then it is unmounted.
 */
import { act, type ReactElement } from 'react';
import { create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { assertReadable } from './unreadable-texts';

type HostNode = ReactTestInstance & { type: string };

/** Host nodes are the native views; composites (Button, Pressable…) only wrap them. */
function isHost(node: ReactTestInstance): node is HostNode {
  return typeof node.type === 'string';
}

/** A drawing that only repeats the word next to it: a screen reader skips it, and so do we. */
function isUnseen(node: ReactTestInstance): boolean {
  return node.props['aria-hidden'] === true || node.props.accessibilityElementsHidden === true;
}

function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return isUnseen(node) ? '' : node.children.map(textOf).join('');
}

function nameOf(node: ReactTestInstance): string {
  const label = node.props.accessibilityLabel ?? node.props['aria-label'];
  return typeof label === 'string' ? label : textOf(node);
}

export interface Screen {
  /** Visible texts, from top to bottom. */
  texts: () => string[];
  shows: (text: string) => boolean;
  /** The elements with this role; with a name, only those a screen reader calls that way. */
  allByRole: (role: string, name?: string) => HostNode[];
  byRole: (role: string, name?: string) => HostNode;
  /** The text field with this label. */
  field: (label: string) => HostNode;
  type: (label: string, value: string) => Promise<void>;
  press: (name: string, role?: string) => Promise<void>;
  /** Presses the button of a dialog, when the one that opened it has the same name. */
  pressInDialog: (name: string) => Promise<void>;
  /** Runs something that changes what is displayed, then lets it finish. */
  run: (action: () => void | Promise<void>) => Promise<void>;
  /** Lets time pass; needs `useFakeClock()`. */
  wait: (ms: number) => Promise<void>;
  /** Lets pending promises and effects finish. */
  settle: () => Promise<void>;
  update: (element: ReactElement) => Promise<void>;
  unmount: () => void;
  root: ReactTestInstance;
}

const mountedScreens = new Set<ReactTestRenderer>();

afterEach(() => {
  try {
    mountedScreens.forEach(({ root }) => assertReadable(root));
  } finally {
    act(() => mountedScreens.forEach((mounted) => mounted.unmount()));
    mountedScreens.clear();
  }
});

/** Kept aside because a test may install fake timers. */
const realSetTimeout = setTimeout;

/** Time stands still until `screen.wait(ms)`. The fake API still answers. */
export function useFakeClock(now?: number): void {
  jest.useFakeTimers({ now, doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
}

/** One turn of the event loop, timers included: TanStack Query notifies screens from a timer. */
async function nextTurn(): Promise<void> {
  const isClockFake = setTimeout !== realSetTimeout;
  // One millisecond, not zero: the fake clock postpones the timers set by other timers.
  if (isClockFake) await jest.advanceTimersByTimeAsync(1);
  await new Promise((resolve) => realSetTimeout(resolve, 0));
}

async function settle(turns = 5): Promise<void> {
  await act(async () => {
    for (let turn = 0; turn < turns; turn += 1) await nextTurn();
  });
}

function only(nodes: HostNode[], what: string): HostNode {
  const [node] = nodes;
  if (!node || nodes.length > 1) throw new Error(`Expected one ${what}, found ${nodes.length}`);
  return node;
}

export async function render(element: ReactElement): Promise<Screen> {
  let renderer = null as ReactTestRenderer | null;
  await act(async () => {
    renderer = create(element);
  });
  const mounted = renderer as unknown as ReactTestRenderer;
  mountedScreens.add(mounted);
  await settle();

  const hosts = (predicate: (node: HostNode) => boolean) =>
    mounted.root.findAll((node) => isHost(node) && predicate(node)) as HostNode[];
  const texts = () =>
    hosts((node) => node.type === 'Text' && !isUnseen(node) && !hasTextAncestor(node)).map(textOf);
  const allByRole = (role: string, name?: string) =>
    hosts(
      (node) =>
        (node.props.accessibilityRole ?? node.props.role) === role &&
        (name === undefined || nameOf(node) === name),
    );
  const field = (label: string) =>
    only(
      hosts((node) => node.type === 'TextInput' && nameOf(node) === label),
      `field "${label}"`,
    );

  const run = async (action: () => void | Promise<void>) => {
    await act(async () => action());
    await settle();
  };
  const click = (target: HostNode) => {
    const event = { currentTarget: target, target, stopPropagation: () => undefined };
    return run(() => (target.props.onClick as (event: unknown) => void)(event));
  };

  return {
    get root() {
      return mounted.root;
    },
    texts,
    shows: (text) => texts().some((shown) => shown.includes(text)),
    allByRole,
    byRole: (role, name) => only(allByRole(role, name), `${role} "${name ?? ''}"`),
    field,
    type: async (label, value) => {
      const { onChangeText } = field(label).props;
      await act(async () => (onChangeText as (text: string) => void)(value));
      await settle();
    },
    press: (name, role = 'button') => click(only(allByRole(role, name), `${role} "${name}"`)),
    pressInDialog: (name) => click(only(allByRole('button', name).slice(-1), `button "${name}"`)),
    run,
    wait: (ms) =>
      run(async () => {
        await jest.advanceTimersByTimeAsync(ms);
      }),
    settle,
    update: async (next) => {
      await act(async () => mounted.update(next));
      await settle();
    },
    unmount: () => {
      act(() => mounted.unmount());
      mountedScreens.delete(mounted);
    },
  };
}

function hasTextAncestor(node: ReactTestInstance): boolean {
  for (let current = node.parent; current; current = current.parent) {
    if (isHost(current) && current.type === 'Text') return true;
  }
  return false;
}
