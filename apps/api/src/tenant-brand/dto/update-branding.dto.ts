import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUrl } from 'class-validator';
import { AnnouncedSizeDto } from '../../common/r2/announced-size.dto';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';
import { IsHexColor } from '../validators/hex-color.validator';

/**
 * PATCH /api/admin/tenant/branding — all fields optional (partial update).
 * Pass `null` to logoUrl/faviconUrl to clear them.
 *
 * Anti-SSRF on logoUrl/faviconUrl is enforced by TenantBrandService.update
 * (a file the school sent to our storage). Anti-XSS on colors enforced here via
 * @IsHexColor() regex.
 */
export class UpdateBrandingDto {
  @MayBeLeftOut() @IsHexColor() primaryColor?: string;
  @MayBeLeftOut() @IsHexColor() primaryHover?: string;
  @MayBeLeftOut() @IsHexColor() secondaryColor?: string;
  @MayBeLeftOut() @IsHexColor() emailHeaderColor?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['https'] })
  logoUrl?: string | null;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['https'] })
  faviconUrl?: string | null;
}

/** POST /api/admin/tenant/branding/upload-url body */
export class CreateBrandingUploadUrlDto extends AnnouncedSizeDto {
  /** Which asset is being uploaded */
  @ApiProperty({ enum: ['logo', 'favicon'] })
  @IsString()
  @IsIn(['logo', 'favicon'])
  kind!: 'logo' | 'favicon';

  /** MIME type, must be in the service's allowlist (PNG/JPEG/SVG/ICO) */
  @ApiProperty({ example: 'image/png', description: 'PNG, JPEG, SVG or ICO' })
  @IsString()
  contentType!: string;
}
