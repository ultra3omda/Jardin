import type { ConfigContext } from 'expo/config';

import appConfig from '../app.config';
import app from '../app.json';
import eas from '../eas.json';
import { dependencies } from '../package.json';

describe('the builds of the app', () => {
  it('talk to the real schools only when they go to the stores', () => {
    const apis = Object.entries(eas.build).map(([profile, { env }]) => [
      profile,
      env.EXPO_PUBLIC_API_URL,
    ]);

    expect(Object.fromEntries(apis)).toEqual({
      development: 'https://api-preprod.klasso.tn',
      preview: 'https://api-preprod.klasso.tn',
      production: 'https://api.klasso.tn',
    });
  });

  it('look for updates only if the app can receive them', () => {
    const { updates, runtimeVersion } = appConfig({ config: app.expo } as unknown as ConfigContext);
    const canUpdate = 'expo-updates' in dependencies;

    expect({ updates: !!updates, runtimeVersion: !!runtimeVersion }).toEqual({
      updates: canUpdate,
      runtimeVersion: canUpdate,
    });
  });
});
