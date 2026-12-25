import { crashWords } from '@ecole-saas/shared';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { accessTokenLife, fetchApi } from '@/lib/api/client';
import { reportError } from '@/lib/log';

/** The application around its pages, when it is what breaks. */
const FRAME = 'app';
const MAX_TRACE = 2000;

/** Said once each: somebody may try the same page again and again. */
const said = new Set<string>();

/**
 * Tells whoever maintains Klasso which page broke, and where in the code: never
 * what was written on it. The API passes it on, for people who are signed in.
 */
export function reportCrash(error: unknown, screen = FRAME, trace?: string | null): void {
  reportError(screen, error);
  if (__DEV__ || !accessTokenLife()) return;

  const { name, message, stack } = error instanceof Error ? error : new Error('unknown error');
  const crash = { screen, name, message: crashWords(message) };
  const key = JSON.stringify(crash);
  if (said.has(key)) return;
  said.add(key);

  const report = {
    ...crash,
    trace: (trace ?? placesOf(stack)).trim().slice(0, MAX_TRACE),
    platform: Platform.OS,
    version: Constants.expoConfig?.version ?? 'unknown',
  };
  fetchApi('/api/crash-reports', { method: 'POST', body: JSON.stringify(report) }).catch(
    (sending: unknown) => reportError('crash report', sending),
  );
}

/** A stack begins with the message, which may quote the page. */
function placesOf(stack = ''): string {
  return stack
    .split('\n')
    .filter((line) => /^\s*at /.test(line))
    .join('\n');
}
