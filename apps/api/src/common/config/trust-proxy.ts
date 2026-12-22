import { isIP } from 'node:net';

/** Range names understood by Express (`proxy-addr`). */
const NAMED_RANGES: ReadonlySet<string> = new Set(['loopback', 'linklocal', 'uniquelocal']);

const IPV4 = 4;
const MAX_IPV4_PREFIX = 32;
const MAX_IPV6_PREFIX = 128;

function isAddressOrCidr(entry: string): boolean {
  const [address, prefix, ...extra] = entry.split('/');
  if (extra.length > 0) return false;

  const version = isIP(address);
  if (version === 0) return false;
  if (prefix === undefined) return true;
  if (!/^\d+$/.test(prefix)) return false;

  return Number(prefix) <= (version === IPV4 ? MAX_IPV4_PREFIX : MAX_IPV6_PREFIX);
}

/**
 * Reads `TRUST_PROXY`: the reverse proxies whose `X-Forwarded-For` the API may
 * believe, as a comma-separated list of named ranges (`loopback`, `linklocal`,
 * `uniquelocal`), addresses or CIDR blocks.
 *
 * Without it the API trusts nobody and sees the proxy as the client, so every
 * visitor shares one rate-limit counter. Behind a reverse proxy, list the
 * addresses the proxy connects from — never more.
 *
 * `true` and hop counts are refused on purpose: they would let any client pick
 * its own address, which defeats rate limiting and falsifies the audit log.
 */
export function parseTrustProxy(raw: string | undefined): false | string[] {
  const value = raw?.trim() ?? '';
  if (value === '') return false;

  const entries = value.split(',').map((entry) => entry.trim());
  for (const entry of entries) {
    if (!NAMED_RANGES.has(entry) && !isAddressOrCidr(entry)) {
      throw new Error(
        `TRUST_PROXY: "${entry}" is not a named range (loopback, linklocal, uniquelocal), an IP address or a CIDR block`,
      );
    }
  }
  return entries;
}
