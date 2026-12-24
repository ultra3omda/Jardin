import { NotFoundException } from '@nestjs/common';
import type { FeeType, Prisma } from '@prisma/client';

import { waitForTurn } from '../../attendance/classroom/turn';

/** The fee of the catalogue of this school, unless it was deleted. */
export async function feeTypeOrThrow(
  db: Pick<Prisma.TransactionClient, 'feeType'>,
  tenantId: string,
  id: string,
): Promise<FeeType> {
  const fee = await db.feeType.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!fee) {
    throw new NotFoundException({
      code: 'FEE_TYPE_NOT_FOUND',
      message: "Ce frais n'existe pas ou a été supprimé.",
    });
  }
  return fee;
}

/** Giving a fee to pupils and deleting it wait for each other, whoever asks. */
export async function holdFeeType(
  tx: Prisma.TransactionClient,
  tenantId: string,
  id: string,
): Promise<FeeType> {
  await waitForTurn(tx, `fee-type:${id}`);
  return feeTypeOrThrow(tx, tenantId, id);
}
