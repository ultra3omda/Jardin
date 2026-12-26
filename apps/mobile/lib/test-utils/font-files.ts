import { loadAsync } from 'expo-font';

/**
 * The files asked of `expo-font`, on their way until the test says otherwise:
 * `jest.mock('expo-font', () => ({ loadAsync: jest.fn() }))`, then `holdFontFiles()` before each test.
 */
export const fontFiles = {
  arrive: (): void => undefined,
  fail: (_error: Error): void => undefined,
};

/** Forgets what was asked before, and keeps the next files on their way. */
export function holdFontFiles(): void {
  jest
    .mocked(loadAsync)
    .mockReset()
    .mockImplementation(
      () =>
        new Promise<void>((resolve, reject) => {
          fontFiles.arrive = resolve;
          fontFiles.fail = reject;
        }),
    );
}
