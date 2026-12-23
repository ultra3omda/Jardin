import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, type AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import {
  ActivityPersonDto,
  SchoolActivityPageDto,
  SchoolActivityQueryDto,
} from './dto/school-activity.dto';
import { SchoolActivityService } from './school-activity.service';

@ApiTags('audit')
@ApiBearerAuth('access-token')
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('audit')
export class SchoolActivityController {
  constructor(private readonly activity: SchoolActivityService) {}

  @Get()
  @ApiOperation({ summary: 'Who did what at the school, the latest first' })
  @ApiOkResponse({ type: SchoolActivityPageDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SchoolActivityQueryDto,
  ): Promise<SchoolActivityPageDto> {
    return this.activity.list(user, query);
  }

  @Get('people')
  @ApiOperation({ summary: 'Those who did something, to choose from' })
  @ApiOkResponse({ type: [ActivityPersonDto] })
  people(@CurrentUser() user: AuthenticatedUser): Promise<ActivityPersonDto[]> {
    return this.activity.people(user);
  }
}
