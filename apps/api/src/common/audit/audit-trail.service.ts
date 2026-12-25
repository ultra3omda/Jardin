import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditActor {
  id: string;
  tenantId: string | null;
}

/** For what nobody signed in did: the bank says that a payment is made. */
export interface NobodySignedIn {
  id: null;
  tenantId: string;
}

export interface AuditEvent {
  /** `<entity>.<what happened>`, in the past: `grade.updated`, `period.reopened`. */
  action: string;
  /** The kind of thing it happened to: `grade`, `period`. */
  resource: string;
  /**
   * Ids and values that let someone understand the event later. Never health or
   * discipline content, passwords or tokens: name the field, not its content.
   */
  metadata?: Prisma.InputJsonObject;
}

type AuditWriter = Pick<Prisma.TransactionClient, 'auditLog'>;

/**
 * Who did what, on which record. Give the caller's transaction as `db` so that
 * the action and its trace are kept or lost together.
 */
@Injectable()
export class AuditTrailService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    event: AuditEvent,
    actor: AuditActor | NobodySignedIn,
    meta: RequestMeta = {},
    db: AuditWriter = this.prisma,
  ): Promise<void> {
    await db.auditLog.create({
      data: {
        id: createId(),
        action: event.action,
        resource: event.resource,
        metadata: event.metadata ?? {},
        userId: actor.id,
        tenantId: actor.tenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
  }
}

type AuditValue = string | number | boolean | null;

export interface AuditChanges extends Prisma.InputJsonObject {
  fields: string[];
  values: Record<string, { from: AuditValue; to: AuditValue }>;
}

function toAuditValue(value: unknown): AuditValue {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  // Prisma.Decimal and enums print themselves; anything richer is kept as JSON.
  return typeof value === 'object' && 'toFixed' in value ? String(value) : JSON.stringify(value);
}

/**
 * What an update really changed. `show` lists the fields whose old and new
 * values may be kept; `hide` those that are only named (medical notes…). Fields
 * missing from `after`, or sent unchanged, are left out.
 */
export function describeChanges<T extends object>(
  before: T,
  after: { [K in keyof T]?: T[K] | undefined },
  rules: { show: readonly (keyof T & string)[]; hide?: readonly (keyof T & string)[] },
): AuditChanges {
  const changed = (field: keyof T & string): boolean =>
    after[field] !== undefined && toAuditValue(after[field]) !== toAuditValue(before[field]);

  const shown = rules.show.filter(changed);
  const hidden = (rules.hide ?? []).filter(changed);
  return {
    fields: [...shown, ...hidden],
    values: Object.fromEntries(
      shown.map((field) => [
        field,
        { from: toAuditValue(before[field]), to: toAuditValue(after[field]) },
      ]),
    ),
  };
}
