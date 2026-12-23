import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';

import { R2Service } from '../../common/r2/r2.service';

const UPLOAD_TTL_S = 300;

const PHOTO_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** The platform names every file itself: an id and an extension, directly in the folder. */
const FILE_NAME = /^[a-z0-9]+\.[a-z0-9]+$/;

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
  ) {}

  /** A place for one new file in this folder. */
  async openUpload(folder: string, contentType: string, extension: string): Promise<UploadSlot> {
    const key = `${folder}/${createId()}.${extension}`;
    const uploadUrl = await this.r2.signedPutUrl(key, contentType, UPLOAD_TTL_S, this.bucket);
    return { uploadUrl, finalUrl: `${this.root}/${key}`, expiresIn: UPLOAD_TTL_S };
  }

  /** A place for one new photo in this folder. */
  openPhotoUpload(folder: string, contentType: string): Promise<UploadSlot> {
    const extension = PHOTO_EXTENSIONS[contentType];
    if (!extension) {
      throw new BadRequestException({
        code: 'PHOTO_CONTENT_TYPE_FORBIDDEN',
        message: 'Choisissez une photo au format JPEG, PNG ou WebP.',
      });
    }
    return this.openUpload(folder, contentType, extension);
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

  private get bucket(): string {
    return this.config.get<string>('r2.tenantAssetsBucket', 'ecole-saas-tenant-assets');
  }

  /** Until the storage has a public address, files are named after their bucket. */
  private get root(): string {
    const publicUrl = this.config.get<string>('r2.publicUrl');
    return publicUrl ? publicUrl.replace(/\/+$/, '') : `r2://${this.bucket}`;
  }
}
