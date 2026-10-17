import { validateEnvironment } from './database.config.js';

const validEnvironment = {
  POSTGRES_HOST: 'localhost',
  POSTGRES_PORT: '5432',
  POSTGRES_DB: 'app',
  POSTGRES_USER: 'postgres',
  POSTGRES_PASSWORD: 'secret',
  ADMIN_USERNAME: 'admin',
  ADMIN_PASSWORD: 'test-admin-password',
};

describe('validateEnvironment', () => {
  it('accepts a complete database configuration', () => {
    expect(validateEnvironment(validEnvironment)).toBe(validEnvironment);
  });

  it('reports missing variables clearly', () => {
    const invalid = { ...validEnvironment, POSTGRES_PASSWORD: ' ' };

    expect(() => validateEnvironment(invalid)).toThrow(
      'Missing required environment variable(s): POSTGRES_PASSWORD',
    );
  });

  it('rejects invalid ports', () => {
    expect(() =>
      validateEnvironment({ ...validEnvironment, POSTGRES_PORT: '70000' }),
    ).toThrow('POSTGRES_PORT must be an integer between 1 and 65535');
  });
});
