import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { type Observable, tap } from 'rxjs';

/** What a browser is told about a document it opens by itself. */
@Injectable()
export class ShownByBrowserInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<Response>();
    return next.handle().pipe(
      tap(() => {
        // About a child, on a phone that may be shared.
        response.setHeader('Cache-Control', 'private, no-store');
        // The policy of the API forbids plugins: some browsers show a PDF with one.
        response.removeHeader('Content-Security-Policy');
      }),
    );
  }
}
