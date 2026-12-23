import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * Moves the app to the background or back, as the phone does. Works on the
 * AppState mock that React Native installs under Jest.
 */
export async function moveAppTo(state: AppStateStatus): Promise<void> {
  Object.assign(AppState, { currentState: state });
  const subscriptions = (AppState.addEventListener as jest.Mock).mock;
  await act(async () => {
    subscriptions.calls.forEach(([, listener], index) => {
      const { remove } = subscriptions.results[index]?.value as { remove: jest.Mock };
      const isListening = remove.mock.calls.length === 0;
      if (isListening) (listener as (state: AppStateStatus) => void)(state);
    });
  });
}
