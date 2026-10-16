import 'dotenv/config';
import { DataSource } from 'typeorm';
import { CondoAttributeDefinition } from '../condo/entities/condo-attribute-definition.entity.js';
import { CondoListing } from '../condo/entities/condo-listing.entity.js';
import { CondoPostTemplate } from '../condo/entities/condo-post-template.entity.js';
import { CreateCondoTables1760000000000 } from '../migrations/1760000000000-create-condo-tables.js';
import { RenameCondoAttributeDefinitions1760000000001 } from '../migrations/1760000000001-rename-condo-attribute-definitions.js';
import { CreateCondoPostTemplates1760000000002 } from '../migrations/1760000000002-create-condo-post-templates.js';
import { validateEnvironment } from '../config/database.config.js';

validateEnvironment(process.env);

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST as string,
  port: Number(process.env.POSTGRES_PORT),
  database: process.env.POSTGRES_DB as string,
  username: process.env.POSTGRES_USER as string,
  password: process.env.POSTGRES_PASSWORD as string,
  entities: [CondoListing, CondoAttributeDefinition, CondoPostTemplate],
  migrations: [
    CreateCondoTables1760000000000,
    RenameCondoAttributeDefinitions1760000000001,
    CreateCondoPostTemplates1760000000002,
  ],
  synchronize: false,
});

export default dataSource;
