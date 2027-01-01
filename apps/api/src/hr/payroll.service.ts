import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { PayslipStatus, Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { waitForTurn } from '../attendance/classroom/turn';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type {
  AddPayslipComponentDto,
  CancelPayslipDto,
  GeneratePayslipDto,
  PayslipResponseDto,
} from './dto/payslip.dto';
import { assertEmployee } from './employee';
import { assertHrAdmin, type HrAuthor } from './hr-access';
import { HrNotices } from './hr-notices.service';
import { REFUSAL } from './hr-refusals';
import { answerOf, contractOf, refuseMonthToCome, salaryOfMonth, type PayslipKey } from './payslip-month';
import { findPayslip } from './payslip-reader.service';
import { computePayslipTotals, type PayslipLine } from './payslip-totals';
import {
  amountsOf,
  lineOf,
  PAYSLIP_CANCELLED,
  PAYSLIP_PARTS,
  snapshotOf,
  type PayslipRow,
} from './payslip.mapper';

// Offered here as well: the payslips of the demo schools add up with the same function.
export { computePayslipTotals };

type Tx = Prisma.TransactionClient;

/**
 * Payslips: made from the contract of their month, completed line by line, then issued once
 * and for all. The employee may already have given an issued payslip to a bank: it is never
 * changed nor deleted, only cancelled with a reason and replaced.
 *
 * Those who change the same payslip wait for each other, and its totals are always worked out
 * again from its lines.
 */
@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly notices: HrNotices,
  ) {}

  async generate(
    { userId, period, notes }: GeneratePayslipDto,
    author: HrAuthor,
  ): Promise<PayslipResponseDto> {
    const tenantId = schoolOf(author.actor);
    assertHrAdmin(author.actor);
    // Those who have left too: they still get the payslip of their last month.
    await assertEmployee(this.prisma, tenantId, userId);

    const key = { tenantId, userId, period };
    await refuseMonthToCome(this.prisma, key);
    const draft = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `payslip-of:${tenantId}:${userId}:${period}`);
      const { contractId, baseSalary, currency } = await this.salaryFor(tx, key);
      const totals = computePayslipTotals(baseSalary, []);
      const content = { ...totals, baseSalary, currency, notes: notes ?? null };
      const row = await this.writeDraft(tx, key, content);
      await this.trace(tx, 'payslip.generated', row, { contractId, ...amountsOf(row) }, author);
      return row;
    });
    return answerOf(this.prisma, draft);
  }

  addComponent(
    id: string,
    { label, kind, amount }: AddPayslipComponentDto,
    author: HrAuthor,
  ): Promise<PayslipResponseDto> {
    return this.change(id, author, async (tx, before) => {
      assertDraft(before);
      const line = await tx.payslipComponent.create({
        data: {
          id: createId(),
          tenantId: before.tenantId,
          payslipId: id,
          label: label.trim(),
          kind,
          amount: new Prisma.Decimal(amount),
        },
      });
      const after = await this.save(tx, before, [...before.components, line]);
      const details = { component: lineOf(line), ...netChange(before, after) };
      await this.trace(tx, 'payslip.component_added', after, details, author);
      return after;
    });
  }

  removeComponent(id: string, lineId: string, author: HrAuthor): Promise<PayslipResponseDto> {
    return this.change(id, author, async (tx, before) => {
      assertDraft(before);
      const line = before.components.find((component) => component.id === lineId);
      if (!line) throw new NotFoundException(REFUSAL.PAYSLIP_COMPONENT_NOT_FOUND);
      await tx.payslipComponent.delete({ where: { id: lineId, tenantId: before.tenantId } });
      const left = before.components.filter((component) => component !== line);
      const after = await this.save(tx, before, left);
      const details = { component: lineOf(line), ...netChange(before, after) };
      await this.trace(tx, 'payslip.component_removed', after, details, author);
      return after;
    });
  }

  async issue(id: string, author: HrAuthor): Promise<PayslipResponseDto> {
    const payslip = await this.change(id, author, async (tx, draft) => {
      if (!isDraft(draft)) throw new BadRequestException(REFUSAL.ALREADY_ISSUED);
      await refuseMonthToCome(tx, draft);
      const { netSalary } = computePayslipTotals(draft.baseSalary, draft.components);
      if (netSalary.lt(0)) throw new BadRequestException(REFUSAL.PAYSLIP_NEGATIVE_NET);
      const issued = await this.save(tx, draft, draft.components, {
        status: PayslipStatus.ISSUED,
        issuedAt: new Date(),
      });
      await this.trace(tx, 'payslip.issued', issued, amountsOf(issued), author);
      return issued;
    });
    this.tell(payslip, 'issued', author);
    return payslip;
  }

  async cancel(
    id: string,
    { reason }: CancelPayslipDto,
    author: HrAuthor,
  ): Promise<PayslipResponseDto> {
    const payslip = await this.change(id, author, async (tx, issued) => {
      if (isDraft(issued) || issued.deletedAt) {
        throw new BadRequestException(REFUSAL.PAYSLIP_NOT_ISSUED);
      }
      const cancelled = await this.withdraw(tx, issued);
      const details = { reason: reason.trim(), ...snapshotOf(issued) };
      await this.trace(tx, PAYSLIP_CANCELLED, cancelled, details, author);
      return cancelled;
    });
    this.tell(payslip, 'cancelled', author);
    return payslip;
  }

  async remove(id: string, author: HrAuthor): Promise<void> {
    await this.change(id, author, async (tx, draft) => {
      if (!isDraft(draft)) throw new BadRequestException(REFUSAL.PAYSLIP_ISSUED);
      const removed = await this.withdraw(tx, draft);
      await this.trace(tx, 'payslip.deleted', removed, amountsOf(removed), author);
      return removed;
    });
  }

  /** Reads a payslip, changes it and leaves the trace of it, one person at a time. */
  private async change(
    id: string,
    { actor }: HrAuthor,
    work: (tx: Tx, payslip: PayslipRow) => Promise<PayslipRow>,
  ): Promise<PayslipResponseDto> {
    assertHrAdmin(actor);
    const row = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `payslip:${id}`);
      return work(tx, await findPayslip(tx, id, actor));
    });
    return answerOf(this.prisma, row);
  }

  private tell(
    { id: payslipId, userId, period }: PayslipResponseDto,
    event: 'issued' | 'cancelled',
    { actor }: HrAuthor,
  ): void {
    this.notices.tell(schoolOf(actor), userId, { subject: 'payslip', payslipId, month: period, event });
  }

  private async salaryFor(
    tx: Tx,
    key: PayslipKey,
  ): Promise<{ contractId: string; baseSalary: Prisma.Decimal; currency: string }> {
    const { contract, timeZone } = await contractOf(tx, key);
    if (!contract) throw new BadRequestException(REFUSAL.NO_ACTIVE_CONTRACT);
    const { baseSalary } = salaryOfMonth(contract, key.period, timeZone);
    return { contractId: contract.id, baseSalary, currency: contract.currency };
  }

  /**
   * A deleted draft and a cancelled payslip still hold the only row of their month: it serves
   * again, emptied of what it said.
   */
  private async writeDraft(
    tx: Tx,
    key: PayslipKey,
    content: Omit<Prisma.PayslipUncheckedCreateInput, 'id' | keyof PayslipKey>,
  ): Promise<PayslipRow> {
    const held = await tx.payslip.findFirst({ where: key, select: { id: true, deletedAt: true } });
    if (!held) {
      const data = { id: createId(), ...key, ...content };
      return tx.payslip.create({ data, include: PAYSLIP_PARTS });
    }
    if (!held.deletedAt) throw new ConflictException(REFUSAL.PAYSLIP_PERIOD_EXISTS);

    const { tenantId } = key;
    await tx.payslipComponent.deleteMany({ where: { tenantId, payslipId: held.id } });
    return tx.payslip.update({
      where: { id: held.id, tenantId },
      data: {
        ...content,
        status: PayslipStatus.DRAFT,
        issuedAt: null,
        deletedAt: null,
        createdAt: new Date(),
      },
      include: PAYSLIP_PARTS,
    });
  }

  /** Writes the totals of these lines, with what else changes. */
  private save(
    tx: Tx,
    { id, tenantId, baseSalary }: PayslipRow,
    lines: readonly PayslipLine[],
    data: Prisma.PayslipUpdateInput = {},
  ): Promise<PayslipRow> {
    return tx.payslip.update({
      where: { id, tenantId },
      data: { ...computePayslipTotals(baseSalary, lines), ...data },
      include: PAYSLIP_PARTS,
    });
  }

  private withdraw(tx: Tx, { id, tenantId }: PayslipRow): Promise<PayslipRow> {
    return tx.payslip.update({
      where: { id, tenantId },
      data: { deletedAt: new Date() },
      include: PAYSLIP_PARTS,
    });
  }

  private trace(
    tx: Tx,
    action: string,
    { id: payslipId, userId: employeeId, period }: PayslipRow,
    details: Prisma.InputJsonObject,
    { actor, meta }: HrAuthor,
  ): Promise<void> {
    const metadata = { payslipId, employeeId, period, ...details };
    return this.audit.record({ action, resource: 'payslip', metadata }, actor, meta, tx);
  }
}

function isDraft({ status }: PayslipRow): boolean {
  return status === PayslipStatus.DRAFT;
}

function assertDraft(payslip: PayslipRow): void {
  if (!isDraft(payslip)) throw new BadRequestException(REFUSAL.PAYSLIP_NOT_EDITABLE);
}

function netChange(before: PayslipRow, after: PayslipRow) {
  return { netBefore: before.netSalary.toString(), netAfter: after.netSalary.toString() };
}
