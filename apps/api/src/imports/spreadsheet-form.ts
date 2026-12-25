import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  type NestInterceptor,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import type { Observable } from 'rxjs';

import { LocalePipe } from '../common/http/locale.pipe';
import { inWordsOf, refusal } from './refusal';
import { importTexts } from './texts';

const MEGABYTE = 1024 * 1024;

/**
 * The form of an import: one file, called `file`, and nothing beside it. The reading stops at
 * the first byte or the first part too many, and whoever sent them is told in their language.
 */
export class SpreadsheetForm implements NestInterceptor {
  private readonly form: NestInterceptor;
  private readonly languages = new LocalePipe();

  constructor(
    private readonly heaviest: number,
    private readonly tooLarge: 'CSV_TOO_LARGE' | 'FILE_TOO_LARGE',
  ) {
    // Both stop when the limit is reached, not when it is passed: a file of exactly the
    // heaviest weight, or a form of a single part, would be refused.
    const limits = { fileSize: heaviest + 1, parts: 2, files: 1, fields: 0 };
    const Form = FileInterceptor('file', { limits });
    this.form = new Form();
  }

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<Request>();
    try {
      // The reader fails, with a 500, on the other kinds of messages in several parts.
      if (!request.is('multipart/form-data')) throw refusal('FILE_REQUIRED');
      return await this.form.intercept(context, next);
    } catch (error) {
      const texts = importTexts(this.languages.transform(request.query.locale));
      throw inWordsOf(texts, this.refusalOf(error));
    }
  }

  /** What is wrong with the form, in place of the English words of its reader. */
  private refusalOf(error: unknown): unknown {
    if (!(error instanceof HttpException)) return error;
    const isTooLarge = error.getStatus() === HttpStatus.PAYLOAD_TOO_LARGE.valueOf();
    return isTooLarge
      ? refusal(this.tooLarge, { megabytes: this.heaviest / MEGABYTE })
      : refusal('FILE_REQUIRED');
  }
}
