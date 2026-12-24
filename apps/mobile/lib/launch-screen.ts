import * as SplashScreen from 'expo-splash-screen';
import { Platform } from 'react-native';

/** The id of what public/index.html shows while the web version of the app loads. */
const LAUNCH_SCREEN_ID = 'launch';

/** Takes away what is shown while the app starts, once there is something else to show. */
export function hideLaunchScreen(): void {
  if (Platform.OS === 'web') {
    document.getElementById(LAUNCH_SCREEN_ID)?.remove();
    return;
  }
  SplashScreen.hideAsync().catch(() => {
    /* Already hidden. */
  });
}
