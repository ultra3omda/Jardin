import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { PageQueryDto, SearchPageQueryDto } from '../student-health/shared/list-page';
import { ContactsService } from './contacts.service';
import { ConversationsService } from './conversations.service';
import {
  ContactsResponseDto,
  ConversationResponseDto,
  CreateConversationDto,
  ListConversationsResponseDto,
  ListMessagesQueryDto,
  ListMessagesResponseDto,
  MessageResponseDto,
  SendMessageDto,
} from './dto/messaging.dto';
import { MessagingService } from './messaging.service';

/**
 * V3-B — REST endpoints messaging.
 *
 *  POST   /messaging/conversations             — create or return existing 1:1
 *  GET    /messaging/conversations              — list of my conversations
 *  GET    /messaging/conversations/:id          — one of them
 *  GET    /messaging/conversations/:id/messages — paginated history
 *  POST   /messaging/messages                   — send a message
 *  POST   /messaging/conversations/:id/read     — mark all as read
 */
@ApiTags('messaging')
@ApiBearerAuth()
@Controller('messaging')
export class MessagingController {
  constructor(
    private readonly service: MessagingService,
    private readonly conversations: ConversationsService,
    private readonly people: ContactsService,
  ) {}

  @Post('conversations')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Open a 1:1 conversation (creates if missing)' })
  @ApiResponse({ status: 200, type: ConversationResponseDto })
  open(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConversationDto,
  ): Promise<ConversationResponseDto> {
    return this.conversations.open(dto, user);
  }

  @Get('conversations')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'List my conversations (ordered by recent activity)' })
  @ApiResponse({ status: 200, type: ListConversationsResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<ListConversationsResponseDto> {
    return this.conversations.list(query, user);
  }

  @Get('conversations/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'One of my conversations, without its messages' })
  @ApiResponse({ status: 200, type: ConversationResponseDto })
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ConversationResponseDto> {
    return this.conversations.get(id, user);
  }

  @Get('contacts')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Users I can start a 1:1 conversation with (role-scoped)' })
  @ApiResponse({ status: 200, type: ContactsResponseDto })
  contacts(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SearchPageQueryDto,
  ): Promise<ContactsResponseDto> {
    return this.people.list(query, user);
  }

  @Get('conversations/:id/messages')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Paginated message history (cursor by `before` message id)' })
  @ApiResponse({ status: 200, type: ListMessagesResponseDto })
  messages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: ListMessagesQueryDto,
  ): Promise<ListMessagesResponseDto> {
    return this.service.listMessages(id, query, user);
  }

  @Post('messages')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Send a message (told live to the open pages of both people)' })
  @ApiResponse({ status: 201, type: MessageResponseDto })
  @ApiResponse({ status: 429, description: 'Too many messages in a minute' })
  send(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendMessageDto,
  ): Promise<MessageResponseDto> {
    return this.service.sendMessage(dto, user);
  }

  @Post('conversations/:id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Mark all messages in conversation as read' })
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<void> {
    return this.service.markRead(id, user);
  }
}
