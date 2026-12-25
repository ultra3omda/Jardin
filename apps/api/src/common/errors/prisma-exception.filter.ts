import { type ArgumentsHost, Catch, HttpStatus, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import * as Sentry from '@sentry/nestjs';
import type { Response } from 'express';

interface Answer {
  status: HttpStatus;
  code: string;
  message: string;
  /** True when the request was fine and our side failed: worth an alert. */
  ours?: boolean;
}

const ANSWERS: Readonly<Record<string, Answer>> = {
  P2000: {
    status: HttpStatus.BAD_REQUEST,
    code: 'VALUE_TOO_LONG',
    message: 'Une des valeurs saisies est trop longue.',
  },
  P2002: {
    status: HttpStatus.CONFLICT,
    code: 'ALREADY_EXISTS',
    message: 'Cet élément existe déjà.',
  },
  P2003: {
    status: HttpStatus.CONFLICT,
    code: 'REFERENCE_CONFLICT',
    message: "Cet élément est lié à un autre qui n'existe pas ou qui en dépend encore.",
  },
  P2020: {
    status: HttpStatus.BAD_REQUEST,
    code: 'VALUE_OUT_OF_RANGE',
    message: 'Une des valeurs saisies est hors limites.',
  },
  P2024: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'TEMPORARILY_UNAVAILABLE',
    message: 'Le service est momentanément occupé. Réessayez dans un instant.',
    ours: true,
  },
  P2025: {
    status: HttpStatus.NOT_FOUND,
    code: 'NOT_FOUND',
    message: 'Cet élément est introuvable.',
  },
  P2028: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    code: 'TEMPORARILY_UNAVAILABLE',
    message: 'Le service est momentanément occupé. Réessayez dans un instant.',
    ours: true,
  },
  P2034: {
    status: HttpStatus.CONFLICT,
    code: 'TRY_AGAIN',
    message: 'Une autre personne modifiait le même élément. Réessayez.',
  },
};

/** A value the database layer cannot accept: a hole in the validation of a DTO. */
const INVALID_INPUT: Answer = {
  status: HttpStatus.BAD_REQUEST,
  code: 'INVALID_INPUT',
  message: 'Une des valeurs envoyées est invalide.',
  ours: true,
};

const TENANT_FIELD = 'tenantId';

/**
 * Safety net for the database errors a service did not handle itself: people
 * get a status and a sentence they can act on instead of a 500, and the
 * database wording never leaves the server. Services keep throwing their own,
 * more precise errors where they know better.
 *
 * Registered after SentryGlobalFilter: Nest gives the last registered filter
 * the first say on the types it declares.
 */
@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  override catch(
    exception: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ): void {
    const isKnown = exception instanceof Prisma.PrismaClientKnownRequestError;
    const answer = isKnown ? ANSWERS[exception.code] : INVALID_INPUT;

    if (!answer || answer.ours) {
      Sentry.captureException(exception, { tags: this.tagsOf(exception) });
      this.logger.error(isKnown ? `database error ${exception.code}` : 'invalid database input');
    }
    if (!answer) {
      super.catch(exception, host);
      return;
    }

    const fields = isKnown ? this.fieldsOf(exception) : [];
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(answer.status)
      .json({
        statusCode: answer.status,
        code: answer.code,
        message: answer.message,
        ...(fields.length > 0 ? { fields } : {}),
      });
  }

  /** What the report says of the error: its own words quote the data and are left out. */
  private tagsOf(
    exception: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
  ): Record<string, string> {
    if (exception instanceof Prisma.PrismaClientValidationError) {
      return { 'database.error': 'invalid input' };
    }
    const model = exception.meta?.modelName;
    return {
      'database.error': exception.code,
      ...(typeof model === 'string' ? { 'database.model': model } : {}),
    };
  }

  /** Columns of the unique rule that was broken, without the tenant everybody shares. */
  private fieldsOf(exception: Prisma.PrismaClientKnownRequestError): string[] {
    const target = exception.meta?.target;
    if (!Array.isArray(target)) return [];
    return target.filter(
      (field): field is string => typeof field === 'string' && field !== TENANT_FIELD,
    );
  }
}
