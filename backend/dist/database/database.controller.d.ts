import { DatabaseService } from './database.service.js';
export declare class DatabaseController {
    private readonly databaseService;
    constructor(databaseService: DatabaseService);
    getHealth(): {
        status: 'ok' | 'error';
        connected: boolean;
    };
}
