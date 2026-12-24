import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { type ParentStudent, type Prisma, RelationType, UserRole } from '@prisma/client';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { type AuditActor, AuditTrailService } from '../common/audit/audit-trail.service';
import { sameText } from '../common/prisma/same-text';
import { normalizeEmail } from '../users/accounts/new-account';

/** How a parent came to see a child. Kept in the audit trail. */
export type LinkOrigin =
  | 'manual'
  | 'student_created'
  | 'student_updated'
  | 'student_imported'
  | 'account_opened';

/** Who opens or closes a file, for the audit trail. */
export interface LinkAuthor {
  actor: AuditActor;
  meta?: RequestMeta;
}

export interface NewParentLink {
  tenantId: string;
  parentUserId: string;
  studentId: string;
  relationType: RelationType;
  isPrimaryContact: boolean;
}

/** A parent account that is open: the only kind a child can be linked to. */
export interface OpenParentAccount {
  id: string;
  tenantId: string;
  email: string;
}

/** Nobody said who the person is to the child: the direction can correct it on the file. */
const UNKNOWN_RELATION = RelationType.OTHER;

/**
 * Parents see their children through a `ParentStudent` link and nothing else.
 * The address written on a pupil's file only says which account to link: this is
 * the one place that turns it into a link, always inside the caller's transaction.
 */
@Injectable()
export class ParentLinksService {
  constructor(private readonly audit: AuditTrailService) {}

  /** The open parent account that uses an address in this school. */
  async findParent(
    db: Prisma.TransactionClient,
    tenantId: string,
    email: string,
  ): Promise<OpenParentAccount | null> {
    const parent = await db.user.findFirst({
      where: { tenantId, email: normalizeEmail(email), role: UserRole.PARENT, deletedAt: null },
      select: { id: true, email: true },
    });
    return parent && { ...parent, tenantId };
  }

  /** Opens the file of a child to a parent, and keeps the trace of it. */
  async open(
    tx: Prisma.TransactionClient,
    link: NewParentLink,
    origin: LinkOrigin,
    { actor, meta }: LinkAuthor,
  ): Promise<ParentStudent> {
    const created = await tx.parentStudent.create({ data: { id: createId(), ...link } });
    await this.audit.record(
      {
        action: 'parent_link.created',
        resource: 'parent_link',
        metadata: { ...describeLink(created), origin },
      },
      actor,
      meta,
      tx,
    );
    return created;
  }

  /** Same for the new pupils of a file: one trace, with every pair in it. */
  async openMany(
    tx: Prisma.TransactionClient,
    links: readonly NewParentLink[],
    origin: LinkOrigin,
    { actor, meta }: LinkAuthor,
  ): Promise<void> {
    if (links.length === 0) return;
    await tx.parentStudent.createMany({
      data: links.map((link) => ({ id: createId(), ...link })),
    });
    await this.audit.record(
      {
        action: 'parent_link.created',
        resource: 'parent_link',
        metadata: {
          origin,
          links: links.map(({ parentUserId, studentId, relationType }) => ({
            parentUserId,
            studentId,
            relationType,
          })),
        },
      },
      actor,
      meta,
      tx,
    );
  }

  /** Same, unless the parent already sees the child. */
  async openIfMissing(
    tx: Prisma.TransactionClient,
    parent: OpenParentAccount,
    studentId: string,
    origin: LinkOrigin,
    author: LinkAuthor,
    relationType: RelationType = UNKNOWN_RELATION,
  ): Promise<void> {
    const { id: parentUserId, tenantId } = parent;
    const links = await tx.parentStudent.findMany({
      where: { tenantId, studentId },
      select: { parentUserId: true, isPrimaryContact: true },
    });
    if (links.some((link) => link.parentUserId === parentUserId)) return;

    const isPrimaryContact = !links.some((link) => link.isPrimaryContact);
    const link = { tenantId, parentUserId, studentId, relationType, isPrimaryContact };
    await this.open(tx, link, origin, author);
  }

  /**
   * Links every child whose file names this parent by address. To call when an
   * account is opened or reopened: the file is often written before the account.
   */
  async openForAddress(
    tx: Prisma.TransactionClient,
    parent: OpenParentAccount,
    author: LinkAuthor,
  ): Promise<void> {
    const children = await tx.student.findMany({
      where: {
        tenantId: parent.tenantId,
        parentEmail: sameText(parent.email),
        parentRelations: { none: { parentUserId: parent.id } },
      },
      select: { id: true },
    });
    for (const child of children) {
      await this.openIfMissing(tx, parent, child.id, 'account_opened', author);
    }
  }
}

/** What the audit trail keeps of a link: ids, never names. */
export function describeLink(link: ParentStudent): Prisma.InputJsonObject {
  return {
    relationId: link.id,
    parentUserId: link.parentUserId,
    studentId: link.studentId,
    relationType: link.relationType,
    isPrimaryContact: link.isPrimaryContact,
  };
}
