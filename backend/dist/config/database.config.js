import { registerAs } from '@nestjs/config';
export const databaseConfig = registerAs('database', () => ({
    type: 'postgres',
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT),
    database: process.env.POSTGRES_DB,
    username: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    autoLoadEntities: true,
    synchronize: false,
}));
const requiredVariables = [
    'POSTGRES_HOST',
    'POSTGRES_PORT',
    'POSTGRES_DB',
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
];
export function validateEnvironment(config) {
    const missing = requiredVariables.filter((name) => {
        const value = config[name];
        return typeof value !== 'string' || value.trim().length === 0;
    });
    if (missing.length > 0) {
        throw new Error(`Missing required environment variable(s): ${missing.join(', ')}`);
    }
    const port = Number(config.POSTGRES_PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('POSTGRES_PORT must be an integer between 1 and 65535');
    }
    return config;
}
//# sourceMappingURL=database.config.js.map