import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const SIGNED_URL_DEFAULT_TTL_S = 24 * 60 * 60;

/** A file whose weight, in bytes, was accepted. */
interface FileToSign {
  contentType: string;
  size: number;
}

/** The phone app shows these words as they are. */
const NO_STORAGE = {
  code: 'R2_NOT_CONFIGURED',
  message: "L'envoi de fichiers n'est pas disponible pour le moment.",
};

/**
 * Thin wrapper around the S3-compatible Cloudflare R2 API.
 *
 * Boots in "disabled" mode if any of the 3 secret env vars is missing
 * (local dev / CI without R2 still starts up). Any call into a disabled
 * service throws `ServiceUnavailableException` so callers fail clean
 * rather than silently swallow exports / uploads.
 */
@Injectable()
export class R2Service {
  private readonly logger = new Logger(R2Service.name);
  private readonly client: S3Client | null;
  private readonly bucketName: string;
  private readonly enabled: boolean;

  constructor(private readonly config: ConfigService) {
    const accountId = this.config.get<string | undefined>('r2.accountId');
    const accessKeyId = this.config.get<string | undefined>('r2.accessKeyId');
    const secretAccessKey = this.config.get<string | undefined>('r2.secretAccessKey');
    this.bucketName = this.config.get<string>('r2.bucketName', 'ecole-saas-exports');

    if (!accountId || !accessKeyId || !secretAccessKey) {
      this.logger.warn(
        'R2Service: missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY — running in DISABLED mode. RGPD exports will fail with 503.',
      );
      this.client = null;
      this.enabled = false;
      return;
    }

    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
      // By default the SDK puts a checksum in the links given to browsers: the one
      // of an empty file, since it does not have the real one.
      requestChecksumCalculation: 'WHEN_REQUIRED',
    });
    this.enabled = true;
    this.logger.log(`R2Service: configured for bucket "${this.bucketName}"`);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Upload a Buffer to the bucket at `key`. Throws ServiceUnavailableException
   * if R2 is not configured.
   */
  async putBuffer(key: string, body: Buffer, contentType: string): Promise<void> {
    if (!this.enabled || !this.client) {
      throw new ServiceUnavailableException(NO_STORAGE);
    }
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  /**
   * Generate a pre-signed GET URL for the given object key.
   * Default TTL: 24 hours. Throws ServiceUnavailableException if R2 is not
   * configured.
   */
  async signedGetUrl(
    key: string,
    expiresInSeconds: number = SIGNED_URL_DEFAULT_TTL_S,
  ): Promise<string> {
    if (!this.enabled || !this.client) {
      throw new ServiceUnavailableException(NO_STORAGE);
    }
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucketName, Key: key }),
      { expiresIn: expiresInSeconds },
    );
  }

  /**
   * V1.6 — Generate a pre-signed PUT URL so the client (browser) can upload
   * directly to R2 without proxying through our API. Optionally targets
   * a different bucket than the default (e.g. tenant-assets vs exports).
   * The storage refuses any file but the one announced: this type, this weight.
   * How heavy it may be is for the caller to say (`acceptedSize`).
   *
   * Default TTL: 5 minutes (uploads should happen quickly after URL handoff).
   */
  async signedPutUrl(
    key: string,
    { contentType, size }: FileToSign,
    expiresInSeconds: number = 300,
    bucket?: string,
  ): Promise<string> {
    if (!this.enabled || !this.client) {
      throw new ServiceUnavailableException(NO_STORAGE);
    }
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: bucket ?? this.bucketName,
        Key: key,
        ContentType: contentType,
        ContentLength: size,
      }),
      // The type is left out of the signature by default: a link for a photo would take a web
      // page. Browsers say the weight of what they send by themselves.
      {
        expiresIn: expiresInSeconds,
        signableHeaders: new Set(['content-type', 'content-length']),
      },
    );
  }
}
