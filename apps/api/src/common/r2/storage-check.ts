import type { R2Service } from './r2.service';

/** One of the two spaces where files are kept. */
export interface Space {
  /** As whoever maintains Klasso calls it. */
  name: string;
  /** The setting that says which bucket it is. */
  setting: 'R2_TENANT_ASSETS_BUCKET' | 'R2_BUCKET_NAME';
  bucket: string;
  /** Where anybody reads it. None for a space that is only read by signed links. */
  publicUrl?: string;
}

/** What a space still lacks: nothing when a file can be sent there, then read. */
export interface CheckedSpace {
  space: Space;
  toSet: string[];
}

interface Means {
  r2: Pick<R2Service, 'signedPutUrl'>;
  /** The addresses people open Klasso at. */
  origins: readonly string[];
  fetch: typeof fetch;
}

/** Always the same file: the checks leave one, however many there are. */
const KEY = 'check-storage/essai.txt';
const TEXT = 'Klasso : essai du stockage.';
const FILE = { contentType: 'text/plain', size: Buffer.byteLength(TEXT) };
const LINK_LIFE_S = 60;

/**
 * Sends a small file to each space the way a browser does, and reads it again. A space that
 * refuses says so to the browser alone: the person sees a failed connection, and nothing is
 * written on the server.
 */
export function checkStorage(spaces: readonly Space[], means: Means): Promise<CheckedSpace[]> {
  return Promise.all(
    spaces.map(async (space) => ({ space, toSet: await whatIsMissing(space, means) })),
  );
}

async function whatIsMissing(space: Space, means: Means): Promise<string[]> {
  try {
    const link = await means.r2.signedPutUrl(KEY, FILE, LINK_LIFE_S, space.bucket);
    return [
      ...(await refusedOrigins(link, means)),
      ...((await refusedKey(link, means)) ?? (await unreadable(space, means))),
    ];
  } catch (error) {
    // `fetch` says a TypeError when nobody answers at this address.
    if (error instanceof TypeError) return ['ne répond pas : vérifier R2_ACCOUNT_ID.'];
    throw error;
  }
}

/** Before it sends a file elsewhere, a browser asks whether this page may. */
async function refusedOrigins(link: string, means: Means): Promise<string[]> {
  const refused: string[] = [];
  for (const origin of means.origins) {
    const { headers } = await means.fetch(link, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
    if (![origin, '*'].includes(headers.get('access-control-allow-origin') ?? '')) {
      refused.push(origin);
    }
  }
  if (refused.length === 0) return [];
  return [
    `n'accepte pas les fichiers envoyés depuis ${refused.join(', ')} : compléter sa règle CORS.`,
  ];
}

/** Null when the file was taken. */
async function refusedKey(link: string, means: Means): Promise<string[] | null> {
  const answer = await means.fetch(link, {
    method: 'PUT',
    headers: { 'Content-Type': FILE.contentType },
    body: TEXT,
  });
  if (answer.ok) return null;
  const reason = /<Code>(\w+)<\/Code>/.exec(await answer.text())?.[1] ?? '';
  return [
    `refuse la clé (${`${answer.status} ${reason}`.trim()}) : lui donner le droit « Object Read & Write » sur cet espace.`,
  ];
}

async function unreadable({ publicUrl }: Space, means: Means): Promise<string[]> {
  if (!publicUrl) return [];
  const answer = await means.fetch(`${publicUrl.replace(/\/+$/, '')}/${KEY}`);
  if (answer.ok && (await answer.text()) === TEXT) return [];
  return [
    `ne se lit pas à son adresse publique (${answer.status}) : R2_PUBLIC_URL doit être celle de cet espace.`,
  ];
}
