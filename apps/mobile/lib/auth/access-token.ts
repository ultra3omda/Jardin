/** What the app needs to know about an access token, read from its JWT claims. */
export interface AccessTokenInfo {
  /** Who the token speaks for; null when the token is unreadable. */
  userId: string | null;
  /** How long the API accepts the token, from the moment it is issued. */
  lifetimeMs: number | null;
}

interface Claims {
  sub?: unknown;
  iat?: unknown;
  exp?: unknown;
}

function decodeClaims(token: string): Claims {
  const payload = token.split('.')[1];
  if (!payload) return {};
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const claims = JSON.parse(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')),
    ) as unknown;
    return typeof claims === 'object' && claims !== null ? claims : {};
  } catch {
    return {};
  }
}

/**
 * Reads a token without checking its signature: only the API can do that, and
 * nothing here grants a right. The lifetime comes from `exp - iat` rather than
 * from `exp` alone, because the clock of a phone is often wrong by minutes.
 */
export function readAccessToken(token: string): AccessTokenInfo {
  const { sub, iat, exp } = decodeClaims(token);
  return {
    userId: typeof sub === 'string' ? sub : null,
    lifetimeMs: typeof iat === 'number' && typeof exp === 'number' ? (exp - iat) * 1000 : null,
  };
}
