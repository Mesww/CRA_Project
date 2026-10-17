import { registerAs } from '@nestjs/config';

export interface DatabaseConfig {
  type: 'postgres';
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  autoLoadEntities: true;
  synchronize: false;
}

export const databaseConfig = registerAs(
  'database',
  (): DatabaseConfig => ({
    type: 'postgres',
    host: process.env.POSTGRES_HOST as string,
    port: Number(process.env.POSTGRES_PORT),
    database: process.env.POSTGRES_DB as string,
    username: process.env.POSTGRES_USER as string,
    password: process.env.POSTGRES_PASSWORD as string,
    autoLoadEntities: true,
    synchronize: false,
  }),
);

const requiredVariables = [
  'POSTGRES_HOST',
  'POSTGRES_PORT',
  'POSTGRES_DB',
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
  'ADMIN_USERNAME',
  'ADMIN_PASSWORD',
] as const;

export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const missing = requiredVariables.filter((name) => {
    const value = config[name];
    return typeof value !== 'string' || value.trim().length === 0;
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}`,
    );
  }

  const port = Number(config.POSTGRES_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      'POSTGRES_PORT must be an integer between 1 and 65535',
    );
  }

  if (!/^[a-zA-Z0-9._-]{3,100}$/.test(String(config.ADMIN_USERNAME))) {
    throw new Error('ADMIN_USERNAME must be 3 to 100 letters, numbers, dots, underscores, or hyphens');
  }
  if (String(config.ADMIN_PASSWORD).length < 12 || String(config.ADMIN_PASSWORD).length > 256) {
    throw new Error('ADMIN_PASSWORD must be 12 to 256 characters');
  }

  return config;
}
