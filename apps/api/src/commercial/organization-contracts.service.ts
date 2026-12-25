import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Contract, Prisma } from '@prisma/client';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { acceptedSize, type AnnouncedFile } from '../common/r2/announced-file';
import { R2Service } from '../common/r2/r2.service';
import type { ContractSummaryDto } from './dto/commercial-response.dto';
import { ContractInputDto, CONTRACT_KEY_PREFIX } from './dto/contract-input.dto';
import type { ContractUploadUrlResponseDto } from './dto/contract-upload-url.dto';
import { OrganizationAccessService, type SalesActor } from './organization-access.service';

const UPLOAD_ISSUED = 'commercial.contract.upload_issued';
const UPLOAD_TTL_S = 300;
const DOWNLOAD_TTL_S = 600;

/** The signed contracts, kept as private files. */
@Injectable()
export class OrganizationContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: OrganizationAccessService,
    private readonly r2: R2Service,
    private readonly auditTrail: AuditTrailService,
  ) {}

  /** A link the browser sends the PDF to, and the key that names it afterwards. */
  async createUploadUrl(
    { id }: SalesActor,
    file: AnnouncedFile,
    meta: RequestMeta,
  ): Promise<ContractUploadUrlResponseDto> {
    const accepted = { contentType: file.contentType, size: acceptedSize(file, 'document') };
    const fileKey = `${CONTRACT_KEY_PREFIX}${createId()}.pdf`;
    const uploadUrl = await this.r2.signedPutUrl(fileKey, accepted, UPLOAD_TTL_S);
    await this.auditTrail.record(
      { action: UPLOAD_ISSUED, resource: 'commercial', metadata: { fileKey } },
      { id, tenantId: null },
      meta,
    );
    return { uploadUrl, fileKey };
  }

  /** Adds a contract to a school registered without one, or its next one. */
  async attach(
    organizationId: string,
    dto: ContractInputDto,
    actor: SalesActor,
    meta: RequestMeta,
  ): Promise<ContractSummaryDto> {
    const { id: tenantId } = await this.access.findOrThrow(organizationId, actor);
    const contract = await this.prisma.$transaction(async (tx) => {
      const attached = await this.create(tx, tenantId, dto, actor);
      await this.auditTrail.record(
        {
          action: 'commercial.contract.attached',
          resource: 'commercial',
          metadata: { tenantId, contractId: attached.id },
        },
        { id: actor.id, tenantId: null },
        meta,
        tx,
      );
      return attached;
    });
    return toContractSummary(contract);
  }

  async create(
    tx: Prisma.TransactionClient,
    tenantId: string,
    dto: ContractInputDto,
    actor: SalesActor,
  ): Promise<Contract> {
    await this.assertJustSent(tx, dto.fileKey, actor.id);
    return tx.contract.create({
      data: {
        id: createId(),
        tenantId,
        reference: dto.reference?.trim() || null,
        fileKey: dto.fileKey,
        fileName: dto.fileName,
        signedAt: new Date(dto.signedAt),
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        notes: dto.notes?.trim() || null,
        createdById: actor.id,
      },
    });
  }

  /** A link to read the last contract of a school. */
  async createDownloadUrl(
    organizationId: string,
    actor: SalesActor,
  ): Promise<{ url: string; fileName: string }> {
    const { id: tenantId } = await this.access.findOrThrow(organizationId, actor);
    const contract = await this.prisma.contract.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    if (!contract?.fileKey.startsWith(CONTRACT_KEY_PREFIX)) {
      throw new NotFoundException({
        code: 'CONTRACT_NOT_FOUND',
        message: "Aucun contrat n'est enregistré pour cet établissement.",
      });
    }
    const url = await this.r2.signedGetUrl(contract.fileKey, DOWNLOAD_TTL_S);
    return { url, fileName: contract.fileName };
  }

  /**
   * The storage also holds personal data. A key that merely looks right could name the
   * contract of another agent: only one given to this person, and used once, is taken.
   */
  private async assertJustSent(
    tx: Prisma.TransactionClient,
    fileKey: string,
    actorId: string,
  ): Promise<void> {
    const issued = await tx.auditLog.findFirst({
      where: {
        action: UPLOAD_ISSUED,
        userId: actorId,
        tenantId: null,
        metadata: { path: ['fileKey'], equals: fileKey },
      },
      select: { id: true },
    });
    const used = await tx.contract.findFirst({ where: { fileKey }, select: { id: true } });
    if (issued && !used) return;
    throw new BadRequestException({
      code: 'CONTRACT_FILE_UNKNOWN',
      message: "Le fichier du contrat n'a pas été reçu. Choisissez-le et envoyez-le à nouveau.",
    });
  }
}

export function toContractSummary(contract: Contract): ContractSummaryDto {
  return {
    id: contract.id,
    reference: contract.reference,
    fileName: contract.fileName,
    signedAt: contract.signedAt.toISOString(),
    startDate: contract.startDate.toISOString(),
    endDate: contract.endDate?.toISOString() ?? null,
    notes: contract.notes,
    createdAt: contract.createdAt.toISOString(),
  };
}
