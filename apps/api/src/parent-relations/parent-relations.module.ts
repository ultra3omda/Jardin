import { Global, Module } from '@nestjs/common';

import { ParentLinksService } from './parent-links.service';
import { ParentRelationsController } from './parent-relations.controller';
import { ParentRelationsService } from './parent-relations.service';

/**
 * V3-A — Module Lien Parent ↔ Élève.
 * PrismaService global via PrismaModule (@Global) → pas d'imports nécessaire.
 * @Global() lui aussi : ouvrir un compte parent, créer ou importer un élève
 * passent tous par ParentLinksService.
 */
@Global()
@Module({
  controllers: [ParentRelationsController],
  providers: [ParentRelationsService, ParentLinksService],
  exports: [ParentRelationsService, ParentLinksService],
})
export class ParentRelationsModule {}
