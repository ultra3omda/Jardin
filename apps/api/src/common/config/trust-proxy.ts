import { isIP } from 'node:net';

/** Range names understood by Express (`proxy-addr`). */
const NAMED_RANGES: ReadonlySet<string> = new Set(['loopback', 'linklocal', 'uniquelocal']);

const IPV4 = 4;
const MAX_IPV4_PREFIX = 32;
const MAX_IPV6_PREFIX = 128;
/** Widest private blocks: 10.0.0.0/8 and fc00::/7. Anything wider reaches public addresses. */
const MIN_IPV4_PREFIX = 8;
const MIN_IPV6_PREFIX = 7;
const IPV4_MAPPED_PREFIX = '::ffff:';

/** Compressed lower-case form of an IPv6 address, or `null` when it has no such form (zone ids). */
function canonicalIpv6(address: string): string | null {
  try {
    return new URL(`http://[${address}]`).hostname.slice(1, -1);
  } catch {
    return null;
  }
}

/** Why an entry is refused, or `null` when it is an acceptable address or CIDR block. */
function addressProblem(entry: string): string | null {
  const [address, prefix, ...extra] = entry.split('/');
  const version = isIP(address);
  if (extra.length > 0 || version === 0) {
    return 'is not a named range (loopback, linklocal, uniquelocal), an IP address or a CIDR block';
  }

  if (version !== IPV4) {
    const canonical = canonicalIpv6(address);
    if (canonical === null) return 'is not a plain IPv6 address';
    // Express reads an IPv4-mapped block as an IPv4 one with a mangled prefix,
    // which ends up trusting every IPv4 address.
    if (canonical.startsWith(IPV4_MAPPED_PREFIX)) {
      return 'is an IPv4-mapped IPv6 address: write the IPv4 form instead';
    }
  }

  if (prefix === undefined) return null;
  if (!/^\d+$/.test(prefix)) return 'has an invalid prefix length';

  const [narrowest, widest] =
    version === IPV4 ? [MAX_IPV4_PREFIX, MIN_IPV4_PREFIX] : [MAX_IPV6_PREFIX, MIN_IPV6_PREFIX];
  const length = Number(prefix);
  if (length > narrowest) return 'has an invalid prefix length';
  if (length < widest) return `is wider than /${widest} and would cover public addresses`;
  return null;
}

/**
 * Reads `TRUST_PROXY`: the reverse proxies whose `X-Forwarded-For` the API may
 * believe, as a comma-separated list of named ranges (`loopback`, `linklocal`,
 * `uniquelocal`), addresses or CIDR blocks.
 *
 * Without it the API trusts nobody and sees the proxy as the client, so every
 * client shares one rate-limit counter. Behind a reverse proxy, list the
 * addresses the proxy connects from — never more.
 *
 * Anything that would let a client pick its own address is refused on purpose
 * (`true`, hop counts, blocks reaching public addresses): it would defeat rate
 * limiting and falsify the audit log.
 */
export function parseTrustProxy(raw: string | undefined): false | string[] {
  const value = raw?.trim() ?? '';
  if (value === '') return false;

  const entries = value.split(',').map((entry) => entry.trim());
  for (const entry of entries) {
    if (NAMED_RANGES.has(entry)) continue;
    const problem = addressProblem(entry);
    if (problem !== null) throw new Error(`TRUST_PROXY: "${entry}" ${problem}`);
  }
  return entries;
}
