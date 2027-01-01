import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { JSX } from 'react';
import { ActivityIndicator, Image } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { assertReadable } from '@/lib/test-utils/unreadable-texts';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
export const RENDER_TIMEOUT_MS = 60_000;

let client: QueryClient | null = null;
let mounted: ReactTestRenderer | null = null;

/** Opens a screen with an empty cache and waits for its first requests to be answered. */
export async function open(screen: JSX.Element): Promise<void> {
  // Without `Infinity`, the clean-up timers of the cache keep the test process alive.
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  const provider = <QueryClientProvider client={client}>{screen}</QueryClientProvider>;
  await act(async () => {
    mounted = create(provider);
  });
  await settle();
}

/** Asks again for what is on the screen, as the app does when it comes back to the front. */
export async function readAgain(): Promise<void> {
  await act(async () => client?.invalidateQueries());
  await settle();
}

/** Closes the screen, whose texts have to be readable to the end. */
export async function close(): Promise<void> {
  try {
    if (mounted) assertReadable(root());
  } finally {
    await act(async () => mounted?.unmount());
    client?.clear();
    mounted = null;
  }
}

/** Lets the requests in flight be answered and the screen redraw. */
async function settle(): Promise<void> {
  let before: number;
  do {
    before = answered();
    await act(async () => {
      do {
        await new Promise((resolve) => setTimeout(resolve, 5));
      } while (client?.isFetching() || client?.isMutating());
    });
    // What is drawn from an answer may ask for something in turn.
  } while (answered() > before);
}

/** How many answers the screen has received. It hears of each a moment after. */
function answered(): number {
  const queries = client?.getQueryCache().getAll() ?? [];
  const sent = client?.getMutationCache().getAll() ?? [];
  return queries.reduce(
    (sum, { state }) => sum + state.dataUpdateCount + state.errorUpdateCount,
    sent.filter(({ state }) => state.status !== 'pending').length,
  );
}

function root(): ReactTestInstance {
  if (!mounted) throw new Error('No screen is open');
  return mounted.root;
}

function textOf(node: ReactTestInstance | string): string {
  return typeof node === 'string' ? node : node.children.map(textOf).join('');
}

/** Everything written on the screen, one entry per text element. */
export function texts(): string[] {
  return root()
    .findAll((node) => node.type === 'Text')
    .map(textOf);
}

/** What a screen reader announces: the label if there is one, the text otherwise. */
function nameOf(node: ReactTestInstance): string {
  const label = node.props.accessibilityLabel;
  return typeof label === 'string' ? label : textOf(node);
}

const isPressed = (node: ReactTestInstance | null): node is ReactTestInstance =>
  typeof node?.props.onPress === 'function';

/**
 * A shared component (`Tap`, `Button`, `Card`) hands its press to the one it is made of: the
 * same button, found once at each level. It is counted once, at the outermost.
 */
function buttons(): ReactTestInstance[] {
  return root()
    .findAll(isPressed)
    .filter((node) => !isPressed(node.parent) || nameOf(node.parent) !== nameOf(node));
}

/** The names of everything that can be pressed. */
export function buttonNames(): string[] {
  return buttons().map(nameOf);
}

/** A shared `Button` that is saving is disabled on the pressable it is made of, not on itself. */
const isOff = (button: ReactTestInstance): boolean =>
  [button, ...button.findAll(isPressed)].some((part) => Boolean(part.props.disabled));

/** The buttons in red: what they do is not undone. */
export const dangerButtons = (): string[] =>
  buttons()
    .filter(({ props }) => props.variant === 'danger')
    .map(nameOf);

/** Those of these buttons that a finger cannot press at this moment. */
export const disabledAmong = (...names: string[]): string[] =>
  names.filter((name) => buttons().some((node) => nameOf(node) === name && isOff(node)));

/**
 * Presses the button of this name, or else the last one whose name starts with it, like a
 * finger would: not when it is disabled.
 */
export async function press(name: string): Promise<void> {
  const candidates = buttons().filter((node) => nameOf(node).startsWith(name));
  const button = candidates.filter((node) => nameOf(node) === name).at(-1) ?? candidates.at(-1);
  if (!button) throw new Error(`No button "${name}" among: ${buttonNames().join(' | ')}`);
  if (isOff(button)) throw new Error(`The button "${name}" is disabled`);
  const onPress = button.props.onPress as () => void;
  await act(async () => onPress());
  await settle();
}

/** Two presses before the screen is drawn again, as with a double tap on a slow phone. */
export async function pressTwice(name: string): Promise<void> {
  const button = buttons().find((node) => nameOf(node) === name);
  if (!button) throw new Error(`No button "${name}" among: ${buttonNames().join(' | ')}`);
  const onPress = button.props.onPress as () => void;
  await act(async () => {
    onPress();
    onPress();
  });
  await settle();
}

/**
 * Touches what is announced with this exact name, like a finger: only an element of the phone
 * that answers to touches reacts. A plain view that was given an `onPress` does not.
 */
export async function touch(name: string): Promise<void> {
  const [target] = root().findAll(
    ({ type: kind, props }) =>
      typeof kind === 'string' &&
      props.accessibilityLabel === name &&
      typeof props.onClick === 'function',
  );
  if (!target) throw new Error(`Nothing answers to a touch on "${name}"`);
  const onClick = target.props.onClick as (event: object) => void;
  await act(async () => onClick({ currentTarget: target, target }));
  await settle();
}

/** The field with this exact label. */
function fieldOf(label: string): ReactTestInstance {
  const field = root()
    .findAll(
      ({ props }) => props.accessibilityLabel === label && typeof props.onChangeText === 'function',
    )
    .at(-1);
  if (!field) throw new Error(`No field "${label}"`);
  return field;
}

/** What is written in the field with this exact label. */
export const valueOf = (label: string): string => fieldOf(label).props.value as string;

/** Whether something turns, for what is not there yet. */
export const isWaiting = (): boolean =>
  root().findAll(({ type: kind }) => kind === ActivityIndicator).length > 0;

/** For a route that looks at the screen before it answers, however long it takes to be drawn. */
export async function appears(isThere: () => boolean): Promise<boolean> {
  for (let turn = 0; turn < 200 && !isThere(); turn += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return isThere();
}

/** The addresses of the pictures on screen. */
export function pictures(): string[] {
  return root()
    .findAll(({ type: kind }) => kind === Image)
    .map(({ props }) => (props.source as { uri: string }).uri);
}

/** Types in the field with this exact label before an answer arrives: a route calls it. */
export function typeMeanwhile(label: string, text: string): void {
  const onChangeText = fieldOf(label).props.onChangeText as (value: string) => void;
  onChangeText(text);
}

/** Types in the field with this exact label. */
export async function type(label: string, text: string): Promise<void> {
  await act(async () => typeMeanwhile(label, text));
  await settle();
}
