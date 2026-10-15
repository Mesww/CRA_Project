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
export declare const databaseConfig: (() => DatabaseConfig) & import("@nestjs/config").ConfigFactoryKeyHost<DatabaseConfig>;
export declare function validateEnvironment(config: Record<string, unknown>): Record<string, unknown>;
