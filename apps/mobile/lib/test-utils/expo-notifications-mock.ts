/**
 * Stand-in for expo-notifications: a phone whose owner accepts push alerts,
 * unless `answerPermission('denied')` says otherwise.
 * `jest.mock('expo-notifications', () => jest.requireActual('@/lib/test-utils/expo-notifications-mock'))`
 */
import { Platform } from 'react-native';

type Permission = 'undetermined' | 'granted' | 'denied';
type PushData = Record<string, unknown>;

interface PushNotification {
  request: { identifier: string; content: { data: PushData } };
}

interface PushResponse {
  notification: PushNotification;
}

type Listener<T> = (event: T) => void;

export const PUSH_TOKEN = 'ExponentPushToken[test]';

export const AndroidImportance = { MAX: 5 };
export const setNotificationHandler = jest.fn();
export const setNotificationChannelAsync = jest.fn(async () => null);
export const getExpoPushTokenAsync = jest.fn(async () => ({ data: PUSH_TOKEN }));

let permission: Permission = 'undetermined';
let answer: Permission = 'granted';

export const getPermissionsAsync = jest.fn(async () => ({ status: permission }));
export const requestPermissionsAsync = jest.fn(async () => {
  permission = answer;
  return { status: permission };
});

/** What the person answers when the app asks for the permission. */
export function answerPermission(status: Permission): void {
  permission = 'undetermined';
  answer = status;
}

/** The person allows or blocks the alerts in the settings of the phone. */
export function changePermissionInSettings(status: Permission): void {
  permission = status;
}

const receivedListeners = new Set<Listener<PushNotification>>();
const responseListeners = new Set<Listener<PushResponse>>();
let lastResponse: PushResponse | null = null;
let nextId = 1;

function subscribe<T>(listeners: Set<Listener<T>>, listener: Listener<T>) {
  listeners.add(listener);
  return { remove: () => listeners.delete(listener) };
}

export const addNotificationReceivedListener = (listener: Listener<PushNotification>) =>
  subscribe(receivedListeners, listener);
export const addNotificationResponseReceivedListener = (listener: Listener<PushResponse>) =>
  subscribe(responseListeners, listener);
export const getLastNotificationResponse = jest.fn(() => {
  if (Platform.OS === 'web') throw new Error('getLastNotificationResponse: not available on web');
  return lastResponse;
});
export const clearLastNotificationResponse = jest.fn(() => {
  lastResponse = null;
});

function pushWith(data: PushData): PushNotification {
  nextId += 1;
  return { request: { identifier: `push-${nextId}`, content: { data } } };
}

/** A push arrives while the app is on screen. */
export function receivePush(data: PushData): void {
  const notification = pushWith(data);
  receivedListeners.forEach((listener) => listener(notification));
}

/** The person taps a push. When the app was closed, no listener exists yet: only the last response tells. */
export function tapPush(data: PushData): void {
  const response = { notification: pushWith(data) };
  lastResponse = response;
  responseListeners.forEach((listener) => listener(response));
}
