/* eslint-disable no-console */
/**
 * Says whether files can be sent to the storage (Cloudflare R2), and what is left to set. It
 * sends a small file to each space the way a browser does, and reads it again: the same file
 * every time, which touches no other. Its output names the settings, never their values.
 *
 * On the server: `maintenance.sh <env> check-storage` (docs/operations/file-storage.md).
 */
import { ConfigService } from '@nestjs/config';

import { configuration } from '../src/common/config/configuration';
import { R2Service } from '../src/common/r2/r2.service';
import { checkStorage, type CheckedSpace, type Space } from '../src/common/r2/storage-check';

/** The addresses that the server lets in: the site and the phone app in a browser. */
const originsOf = (setting: string | undefined): string[] =>
  (setting ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

function tell({ space, toSet }: CheckedSpace): void {
  console.log(`${space.name} (${space.setting}) :${toSet.length === 0 ? ' prêt.' : ''}`);
  for (const what of toSet) console.log(`  - ${what}`);
}

async function main(): Promise<void> {
  const settings = configuration();
  const r2 = new R2Service(new ConfigService(settings));
  if (!r2.isEnabled() || !settings.r2.publicUrl) {
    console.log('Stockage non réglé : aucune photo ni aucun document ne peut être envoyé.');
    console.log('  - renseigner les variables R2_* de app.env.');
    process.exitCode = 1;
    return;
  }

  const spaces: Space[] = [
    {
      name: 'Fichiers des écoles',
      setting: 'R2_TENANT_ASSETS_BUCKET',
      bucket: settings.r2.tenantAssetsBucket,
      publicUrl: settings.r2.publicUrl,
    },
    { name: 'Documents privés', setting: 'R2_BUCKET_NAME', bucket: settings.r2.bucketName },
  ];
  const checked = await checkStorage(spaces, {
    r2,
    origins: originsOf(process.env.CORS_ORIGIN),
    fetch,
  });
  checked.forEach(tell);
  if (checked.some(({ toSet }) => toSet.length > 0)) process.exitCode = 1;
}

main().catch((error: unknown) => {
  // Not the message: it may quote the link, which holds a signature.
  console.error(`Échec : ${error instanceof Error ? error.name : 'erreur inconnue'}`);
  process.exitCode = 1;
});
