/**
 * The side of the storage, for the specs about the links it is given: it signs again what it
 * receives (AWS Signature Version 4, written here without the SDK that made the link) and
 * compares.
 */
import { createHash, createHmac } from 'node:crypto';

const ALGORITHM = 'AWS4-HMAC-SHA256';

export const STORAGE_KEYS = {
  accountId: 'account',
  accessKeyId: 'key-id',
  secretAccessKey: 'secret',
} as const;

/** The headers a browser sends with a file: the last one, it sets by itself. */
export interface SentFile {
  'content-type': string;
  'content-length': number;
}

/** Whether the storage takes this file at the address it was given. */
export function isTakenAt(address: string, file: SentFile, method = 'PUT'): boolean {
  const link = new URL(address);
  const read = (name: string): string => link.searchParams.get(`X-Amz-${name}`) ?? '';
  const [, ...scope] = read('Credential').split('/');
  const toSign = [
    ALGORITHM,
    read('Date'),
    scope.join('/'),
    createHash('sha256')
      .update(requestOf(link, file, method))
      .digest('hex'),
  ].join('\n');
  const key = scope.reduce<string | Buffer>(sign, `AWS4${STORAGE_KEYS.secretAccessKey}`);
  return sign(key, toSign).toString('hex') === read('Signature');
}

function sign(key: string | Buffer, text: string): Buffer {
  return createHmac('sha256', key).update(text).digest();
}

/** The request as both sides write it before they sign it. */
function requestOf(link: URL, file: SentFile, method: string): string {
  const names = (link.searchParams.get('X-Amz-SignedHeaders') ?? '').split(';');
  const headers: Record<string, string | number> = { ...file, host: link.host };
  const query = [...link.searchParams]
    .filter(([name]) => name !== 'X-Amz-Signature')
    .map((pair) => pair.map(encodeURIComponent).join('='))
    .sort()
    .join('&');
  return [
    method,
    link.pathname,
    query,
    ...names.map((name) => `${name}:${headers[name]}`),
    '',
    names.join(';'),
    'UNSIGNED-PAYLOAD',
  ].join('\n');
}
