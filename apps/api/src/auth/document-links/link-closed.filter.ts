import { DEFAULT_LOCALE, type Locale, SUPPORTED_LOCALES } from '@ecole-saas/shared';
import { type ArgumentsHost, Catch, type ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';

import { LinkClosedException } from './document-links.service';
import { linkClosedPage } from './link-closed.page';

/** Only a browser comes by a link: it gets a page, in the language it asks for. */
@Catch(LinkClosedException)
export class LinkClosedFilter implements ExceptionFilter<LinkClosedException> {
  catch(closed: LinkClosedException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const asked = http.getRequest<Request>().acceptsLanguages([...SUPPORTED_LOCALES]);
    http
      .getResponse<Response>()
      .status(closed.getStatus())
      .type('html')
      .send(linkClosedPage(asked ? (asked as Locale) : DEFAULT_LOCALE));
  }
}
