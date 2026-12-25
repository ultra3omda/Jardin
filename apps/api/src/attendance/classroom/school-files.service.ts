import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';

import { DemoSchoolsService } from '../../common/demo/demo-schools.service';
import { acceptedSize, type AnnouncedFile, type KindOfFile } from '../../common/r2/announced-file';
import { R2Service } from '../../common/r2/r2.service';

const UPLOAD_TTL_S = 300;

const PHOTO_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** The platform names every file itself: an id and an extension, directly in the folder. */
const FILE_NAME = /^[a-z0-9]+\.[a-z0-9]+$/;

/** Where a file goes. */
export interface Place {
  /** The school of whoever is signed in, never one read from the request. */
  tenantId: string;
  folder: string;
}

export interface UploadSlot {
  /** Where the browser sends the file, for a few minutes. */
  uploadUrl: string;
  /** The address to save with the record once the file is sent. */
  finalUrl: string;
  expiresIn: number;
}

function parseAddress(address: string): URL | null {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

/**
 * The files teachers attach to what they record. They go straight from the
 * browser to the storage, so the API only ever receives an address: it must be
 * one of ours, because other people's screens, and our own server, open it.
 */
@Injectable()
export class SchoolFilesService {
  constructor(
    private readonly r2: R2Service,
    private readonly config: ConfigService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  /** A place for one new file, which must be the one announced. */
  async openUpload(
    { tenantId, folder }: Place,
    file: AnnouncedFile,
    { extension, kind }: { extension: string; kind: KindOfFile },
  ): Promise<UploadSlot> {
    await this.refuseInDemo(tenantId);
    const accepted = { contentType: file.contentType, size: acceptedSize(file, kind) };
    const key = `${folder}/${createId()}.${extension}`;
    const uploadUrl = await this.r2.signedPutUrl(key, accepted, UPLOAD_TTL_S, this.bucket);
    return { uploadUrl, finalUrl: `${this.root}/${key}`, expiresIn: UPLOAD_TTL_S };
  }

  /** A place for one new photo. */
  openPhotoUpload(place: Place, file: AnnouncedFile): Promise<UploadSlot> {
    const extension = PHOTO_EXTENSIONS[file.contentType];
    if (!extension) {
      throw new BadRequestException({
        code: 'PHOTO_CONTENT_TYPE_FORBIDDEN',
        message: 'Choisissez une photo au format JPEG, PNG ou WebP.',
      });
    }
    return this.openUpload(place, file, { extension, kind: 'photo' });
  }

  /** Whether this is the address of a file sent to this folder of our storage. */
  isUploaded(address: string, folder: string): boolean {
    const root = parseAddress(this.root);
    const file = parseAddress(address);
    if (!root || !file) return false;
    const path = `${root.pathname.replace(/\/+$/, '')}/${folder}/`;
    return (
      file.protocol === root.protocol &&
      file.host === root.host &&
      `${file.username}${file.password}${file.search}${file.hash}` === '' &&
      file.pathname.startsWith(path) &&
      FILE_NAME.test(file.pathname.slice(path.length))
    );
  }

  assertUploaded(addresses: readonly string[], folder: string): void {
    if (addresses.every((address) => this.isUploaded(address, folder))) return;
    throw new BadRequestException({
      code: 'PHOTO_URL_FORBIDDEN',
      message: "Cette photo n'a pas été envoyée depuis Klasso. Ajoutez-la de nouveau.",
    });
  }

  /**
   * Anybody enters a demo school with one click, and everybody can open what is in the storage:
   * a stranger would put whatever they want at an address of Klasso.
   */
  private async refuseInDemo(tenantId: string): Promise<void> {
    if (!(await this.demoSchools.isDemo(tenantId))) return;
    throw new ForbiddenException({
      code: 'DEMO_TAKES_NO_FILE',
      message:
        "Cette école de démonstration n'accepte pas de fichiers. Dans la vôtre, vous pourrez en ajouter.",
    });
  }

  private get bucket(): string {
    return this.config.get<string>('r2.tenantAssetsBucket', 'ecole-saas-tenant-assets');
  }

  /** Until the storage has a public address, files are named after their bucket. */
  private get root(): string {
    const publicUrl = this.config.get<string>('r2.publicUrl');
    return publicUrl ? publicUrl.replace(/\/+$/, '') : `r2://${this.bucket}`;
  }
}
