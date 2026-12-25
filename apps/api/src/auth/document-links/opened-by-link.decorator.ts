import {
  applyDecorators,
  type ExecutionContext,
  SetMetadata,
  UseInterceptors,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { ApiQuery } from '@nestjs/swagger';
import type { Request } from 'express';

import { ShownByBrowserInterceptor } from './shown-by-browser.interceptor';

const OPENED_BY_LINK = 'openedByLink';

export const LINK_PARAMETER = 'link';

/**
 * A document that the browser of a phone can show, given the address that
 * `POST /document-links` answers. Only for a GET that returns a file.
 */
export const OpenedByLink = () =>
  applyDecorators(
    SetMetadata(OPENED_BY_LINK, true),
    UseInterceptors(ShownByBrowserInterceptor),
    ApiQuery({
      name: LINK_PARAMETER,
      required: false,
      description: 'Instead of the token, for a browser: see POST /document-links',
    }),
  );

/** The link that a request came by, whatever it is worth. None where links open nothing. */
export function linkOf(request: Request, route: ExecutionContext, reflector: Reflector): unknown {
  const isOpenedByLink = reflector.get<boolean | undefined>(OPENED_BY_LINK, route.getHandler());
  return isOpenedByLink ? request.query[LINK_PARAMETER] : undefined;
}
