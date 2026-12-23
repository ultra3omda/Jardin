/** Preprod and production both run production builds: only the address differs. */
const PREPROD_HOST_PREFIX = 'preprod.';

export function sentryEnvironment(nodeEnv: string | undefined, webUrl: string | undefined): string {
  if (nodeEnv !== 'production') return nodeEnv ?? 'development';
  return webUrl?.includes(`//${PREPROD_HOST_PREFIX}`) ? 'preprod' : 'prod';
}
