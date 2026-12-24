import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { UserRole } from '@prisma/client';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

import { PageDto } from '../../student-health/shared/list-page';

/**
 * V3-B — Messaging DTOs (Socket.IO + REST).
 *
 * Conversation 1:1 entre deux User d'un même tenant. Multi-party reporté V9.
 */

export class CreateConversationDto {
  @ApiProperty({ description: 'User ID du second participant (le premier = sender)' })
  @IsString()
  @MinLength(1)
  recipientUserId!: string;
}

export class SendMessageDto {
  @ApiProperty({ description: 'Conversation ID' })
  @IsString()
  @MinLength(1)
  conversationId!: string;

  @ApiProperty({ description: 'Body du message (texte plain, 1-2000 chars)' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;
}

export class ListMessagesQueryDto {
  @ApiPropertyOptional({ description: 'Cursor : message ID antérieur (pagination)' })
  @IsOptional()
  @IsString()
  before?: string;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ParticipantSummary {
  @ApiProperty() userId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
  @ApiProperty({ description: 'false once they have left the school: nobody would read them' })
  active!: boolean;
}

export class MessagePreview {
  @ApiProperty() id!: string;
  @ApiProperty() body!: string;
  @ApiProperty() senderId!: string;
  @ApiProperty() createdAt!: Date;
}

export class ConversationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
  @ApiProperty({ type: [ParticipantSummary] }) participants!: ParticipantSummary[];
  @ApiPropertyOptional({ type: MessagePreview, description: 'Dernier message, s’il y en a un' })
  lastMessage?: MessagePreview;
  @ApiProperty({ description: "Nombre de messages non lus pour l'utilisateur courant" })
  unreadCount!: number;
}

export class MessageResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() conversationId!: string;
  @ApiProperty() senderId!: string;
  @ApiProperty() body!: string;
  @ApiProperty() createdAt!: Date;
  @ApiPropertyOptional() readAt?: Date | null;
}

export class ListConversationsResponseDto extends PageDto {
  @ApiProperty({ type: [ConversationResponseDto] })
  items!: ConversationResponseDto[];
}

export class ListMessagesResponseDto {
  @ApiProperty({ type: [MessageResponseDto] })
  items!: MessageResponseDto[];
  @ApiProperty({ description: 'true s’il existe encore des messages plus anciens' })
  hasMore!: boolean;
}

/** A user the caller is allowed to start a 1:1 conversation with. */
export class ContactDto {
  @ApiProperty({ description: 'The same as `userId`: every entry of a list has an `id`' })
  id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
  @ApiProperty({
    type: [String],
    description: 'Who they are to the reader: the children of a parent, the classes of a teacher',
  })
  about!: string[];
}

export class ContactsResponseDto extends PageDto {
  @ApiProperty({ type: [ContactDto] })
  items!: ContactDto[];
}
