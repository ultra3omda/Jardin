export interface SecurityHeader {
  key: string;
  value: string;
}

export interface SecurityHeaderOptions {
  /** True when the build targets a real HTTPS origin. */
  httpsDeployment: boolean;
  /** True under `next dev`, whose hot reload needs eval. */
  development?: boolean;
  /** `NEXT_PUBLIC_SENTRY_DSN_WEB` of the build: error reports go to its host. */
  sentryDsn?: string;
  /** `NEXT_PUBLIC_API_URL` of the build: live messages come from there. */
  apiUrl?: string;
}

export function isHttpsDeployment(env: Record<string, string | undefined>): boolean;

export function buildSecurityHeaders(options: SecurityHeaderOptions): SecurityHeader[];
