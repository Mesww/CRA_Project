import { DataSource } from 'typeorm';
import { DatabaseService } from './database.service.js';

describe('DatabaseService', () => {
  const query = vi.fn();
  const dataSource = {
    isInitialized: false,
    query,
  } as unknown as DataSource;

  beforeEach(() => {
    vi.clearAllMocks();
    dataSource.isInitialized = false;
    query.mockResolvedValue([{ '?column?': 1 }]);
  });

  it('checks the connection and reports healthy status', async () => {
    const service = new DatabaseService(dataSource);

    expect(service.getStatus()).toEqual({ status: 'error', connected: false });
    dataSource.isInitialized = true;
    await service.onModuleInit();

    expect(query).toHaveBeenCalledWith('SELECT 1');
    expect(service.getStatus()).toEqual({ status: 'ok', connected: true });
  });

  it('propagates connection failures during initialization', async () => {
    query.mockRejectedValueOnce(new Error('connection refused'));
    const service = new DatabaseService(dataSource);

    await expect(service.onModuleInit()).rejects.toThrow('connection refused');
    expect(service.getStatus()).toEqual({ status: 'error', connected: false });
  });
});
