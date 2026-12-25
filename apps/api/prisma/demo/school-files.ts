/** What visitors sent to the demo schools before the API refused it: photos, homework, a logo. */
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
