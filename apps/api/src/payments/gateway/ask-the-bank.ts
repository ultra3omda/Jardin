import { BadGatewayException, HttpException, type Logger } from '@nestjs/common';

/**
 * Why the bank did not answer goes to the log; the person who waits only needs to
 * know that they can try again.
 */
export async function askTheBank<T>(logger: Logger, question: () => Promise<T>): Promise<T> {
  try {
    return await question();
  } catch (error) {
    if (error instanceof HttpException) throw error; // Payments are not set up.
    logger.error(`The bank did not answer: ${String(error)}`);
    throw new BadGatewayException({
      code: 'PAYMENT_GATEWAY_FAILED',
      message: 'La banque ne répond pas pour le moment. Réessayez dans quelques minutes.',
    });
  }
}
