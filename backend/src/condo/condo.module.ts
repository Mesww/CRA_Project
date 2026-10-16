import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CondoController } from './condo.controller.js';
import { CondoService } from './condo.service.js';
import { CondoAttributeDefinition } from './entities/condo-attribute-definition.entity.js';
import { CondoListing } from './entities/condo-listing.entity.js';
import { CondoPostTemplate } from './entities/condo-post-template.entity.js';
import { PostTemplateService } from './post-template.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CondoListing,
      CondoAttributeDefinition,
      CondoPostTemplate,
    ]),
  ],
  controllers: [CondoController],
  providers: [CondoService, PostTemplateService],
  exports: [TypeOrmModule, CondoService, PostTemplateService],
})
export class CondoModule {}
