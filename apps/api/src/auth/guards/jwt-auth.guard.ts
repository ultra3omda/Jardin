import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

import type { AuthenticatedUser } from '../decorators/current-user.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { DocumentLinksService } from '../document-links/document-links.service';
import { linkOf } from '../document-links/opened-by-link.decorator';

/**
 * Global JWT guard. Bypassed on routes/classes annotated with @Public().
 *
 * On those annotated with @OpenedByLink(), a link stands for the token. Whatever
 * runs next — roles, school, limits — sees its owner as if they had signed in.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly links: DocumentLinksService,
  ) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const link = linkOf(request, context, this.reflector);
    if (link === undefined) return (await super.canActivate(context)) as boolean;
    request.user = await this.links.readerBy(link, request.path);
    return true;
  }
}
