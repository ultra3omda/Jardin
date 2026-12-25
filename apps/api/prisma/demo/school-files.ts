/** The files kept for the demo schools: photos, homework, a logo of their own. */
import { DeleteObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';

import { configuration } from '../../src/common/config/configuration';
import { DEMO_SCHOOL_SLUGS } from '../../src/demo-login/demo-login.tenants';
import type { ResetSchool } from './reset-demo-schools';

/** Where the API keeps the files of the schools: a folder for each school in each of these. */
export const FOLDERS_OF_A_SCHOOL = [
  'activity-reports',
  'circulars',
  'homework',
  'journal',
  'observations',
  'students',
  'tenants',
];

/** The id of a school, and nothing that would lead to the folder of another one. */
const SCHOOL_ID = /^[a-z0-9]{20,}$/;

export interface FileStore {
  client: Pick<S3Client, 'send'>;
  bucket: string;
}

/** The storage that the API uses, or nothing on a machine where it was not set up. */
export function fileStore(): FileStore | null {
  const { accountId, accessKeyId, secretAccessKey, tenantAssetsBucket } = configuration().r2;
  if (!accountId || !accessKeyId || !secretAccessKey) return null;
  return {
    client: new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    }),
    bucket: tenantAssetsBucket,
  };
}

/** What the storage answers when the key of Klasso does not open the space of the schools. */
const REFUSED_KEY = 'AccessDenied';

/**
 * Removes them and says, for the log of the night, what became of them. A key that opens
 * nothing is a setting to correct, not a failure: counted as one, it would fail every
 * night and hide the night that really does. Any other error is thrown.
 */
export async function reportOnFiles(
  store: FileStore | null,
  schools: ResetSchool[],
): Promise<string> {
  if (!store) return 'aucun stockage configuré, rien à retirer.';
  if (!(await isOpen(store))) {
    return "le stockage refuse la clé de Klasso, rien n'a été retiré. À régler : docs/operations/file-storage.md.";
  }
  return `${await removeFiles(store, schools)} retirés.`;
}

async function isOpen({ client, bucket: Bucket }: FileStore): Promise<boolean> {
  try {
    await client.send(new ListObjectsV2Command({ Bucket, MaxKeys: 1 }));
    return true;
  } catch (error: unknown) {
    if (error instanceof Error && error.name === REFUSED_KEY) return false;
    throw error;
  }
}

/**
 * Removes them and says how many there were. To call once the schools are written again:
 * no row speaks of these files any more, and the next night removes what is left when the
 * storage does not answer.
 */
export async function removeFiles(store: FileStore, schools: ResetSchool[]): Promise<number> {
  let removed = 0;
  for (const { id, slug } of schools) {
    if (!DEMO_SCHOOL_SLUGS.includes(slug) || !SCHOOL_ID.test(id)) {
      throw new Error(`Refused: the files of the school ${id} (${slug}) are not those of the demo`);
    }
    for (const folder of FOLDERS_OF_A_SCHOOL) {
      removed += await emptyFolder(store, `${folder}/${id}/`);
    }
  }
  return removed;
}

async function emptyFolder({ client, bucket: Bucket }: FileStore, Prefix: string): Promise<number> {
  let removed = 0;
  let ContinuationToken: string | undefined;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }));
    for (const { Key } of page.Contents ?? []) {
      await client.send(new DeleteObjectCommand({ Bucket, Key }));
      removed += 1;
    }
    ContinuationToken = page.NextContinuationToken;
  } while (ContinuationToken);
  return removed;
}
