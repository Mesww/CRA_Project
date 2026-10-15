import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttributeDefinition } from './entities/attribute-definition.entity.js';
import { CondoListing } from './entities/condo-listing.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([CondoListing, AttributeDefinition])],
  exports: [TypeOrmModule],
})
export class CondoModule {}
