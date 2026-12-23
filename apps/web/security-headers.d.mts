export interface SecurityHeader {
  key: string;
  value: string;
}

export interface SecurityHeaderOptions {
  /** True when the build targets a real HTTPS origin. */
  httpsDeployment: boolean;
}

export function isHttpsDeployment(env: Record<string, string | undefined>): boolean;

export function buildSecurityHeaders(options: SecurityHeaderOptions): SecurityHeader[];
