import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CondoController } from './condo.controller.js';
import { CondoService } from './condo.service.js';
import { CondoAttributeDefinition } from './entities/condo-attribute-definition.entity.js';
import { CondoListing } from './entities/condo-listing.entity.js';
import { CondoPhoto } from './entities/condo-photo.entity.js';
import { CondoPostTemplate } from './entities/condo-post-template.entity.js';
import { PostTemplateService } from './post-template.service.js';
import { CondoPhotoService } from './condo-photo.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CondoListing,
      CondoPhoto,
      CondoAttributeDefinition,
      CondoPostTemplate,
    ]),
  ],
  controllers: [CondoController],
  providers: [CondoService, PostTemplateService, CondoPhotoService],
  exports: [TypeOrmModule, CondoService, PostTemplateService, CondoPhotoService],
})
export class CondoModule {}
