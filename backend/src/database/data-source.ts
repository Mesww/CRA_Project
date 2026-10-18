import 'dotenv/config';
import { DataSource } from 'typeorm';
import { CondoAttributeDefinition } from '../condo/entities/condo-attribute-definition.entity.js';
import { CondoListing } from '../condo/entities/condo-listing.entity.js';
import { CondoPhoto } from '../condo/entities/condo-photo.entity.js';
import { CondoPostTemplate } from '../condo/entities/condo-post-template.entity.js';
import { CreateCondoTables1760000000000 } from '../migrations/1760000000000-create-condo-tables.js';
import { RenameCondoAttributeDefinitions1760000000001 } from '../migrations/1760000000001-rename-condo-attribute-definitions.js';
import { CreateCondoPostTemplates1760000000002 } from '../migrations/1760000000002-create-condo-post-templates.js';
import { ListingStatus1760000000003 } from '../migrations/1760000000003-listing-status.js';
import { CreateAuthTables1760000000004 } from '../migrations/1760000000004-create-auth-tables.js';
import { Moderator } from '../auth/entities/moderator.entity.js';
import { AuthSession } from '../auth/entities/auth-session.entity.js';
import { CreateCondoPhotos1760000000005 } from '../migrations/1760000000005-create-condo-photos.js';
import { AddCondoLocation1760000000006 } from '../migrations/1760000000006-add-condo-location.js';
import { validateEnvironment } from '../config/database.config.js';

validateEnvironment(process.env);

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST as string,
  port: Number(process.env.POSTGRES_PORT),
  database: process.env.POSTGRES_DB as string,
  username: process.env.POSTGRES_USER as string,
  password: process.env.POSTGRES_PASSWORD as string,
  entities: [CondoListing, CondoPhoto, CondoAttributeDefinition, CondoPostTemplate, Moderator, AuthSession],
  migrations: [
    CreateCondoTables1760000000000,
    RenameCondoAttributeDefinitions1760000000001,
    CreateCondoPostTemplates1760000000002,
    ListingStatus1760000000003,
    CreateAuthTables1760000000004,
    CreateCondoPhotos1760000000005,
    AddCondoLocation1760000000006,
  ],
  synchronize: false,
});

export default dataSource;
