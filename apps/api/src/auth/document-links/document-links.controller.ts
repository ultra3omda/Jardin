import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../decorators/current-user.decorator';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';
import { DocumentLinkDto, DocumentLinkRequestDto } from './document-link.dto';
import { DocumentLinksService } from './document-links.service';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('document-links')
export class DocumentLinksController {
  constructor(private readonly links: DocumentLinksService) {}

  @Post()
  @ApiOperation({
    summary: 'An address that a browser without a session can open, for one document',
    description:
      'Works for two minutes, only where the documentation of the document says so. What its owner may not read stays closed.',
  })
  @ApiResponse({ status: 201, type: DocumentLinkDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() { path }: DocumentLinkRequestDto,
  ): Promise<DocumentLinkDto> {
    return { url: await this.links.mint(path, user) };
  }
}
