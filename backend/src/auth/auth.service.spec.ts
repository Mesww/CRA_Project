import { AuthService } from './auth.service.js';
import { hashPassword, verifyPassword } from './password.js';
import type { Moderator } from './entities/moderator.entity.js';

const originalAdminUsername = process.env.ADMIN_USERNAME;
const originalAdminPassword = process.env.ADMIN_PASSWORD;

function setup() {
  const moderator = {
    id: '1', username: 'mod', active: true, mustChangePassword: false, sessionVersion: 0,
    passwordHash: '', createdAt: new Date(), updatedAt: new Date(),
  } as Moderator;
  const moderators = {
    findOne: vi.fn().mockImplementation(async () => moderator),
    findOneBy: vi.fn().mockImplementation(async () => moderator),
    find: vi.fn().mockImplementation(async () => [moderator]),
    create: vi.fn().mockImplementation((value: unknown) => value),
    save: vi.fn().mockImplementation(async (value: unknown) => value),
    update: vi.fn().mockImplementation(async (_where: unknown, changes: Record<string, unknown>) => {
      if (typeof changes.passwordHash === 'string') moderator.passwordHash = changes.passwordHash;
      if (typeof changes.mustChangePassword === 'boolean') moderator.mustChangePassword = changes.mustChangePassword;
      if (changes.sessionVersion) moderator.sessionVersion += 1;
      return { affected: 1 };
    }),
  };
  const sessions = {
    findOneBy: vi.fn(), create: vi.fn().mockImplementation((value: unknown) => value),
    save: vi.fn().mockImplementation(async (value: unknown) => value),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
  };
  return { moderator, moderators, sessions, service: new AuthService(moderators as never, sessions as never) };
}

describe('AuthService', () => {
  beforeEach(() => {
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'a-long-admin-password';
  });

  afterAll(() => {
    if (originalAdminUsername === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = originalAdminUsername;
    if (originalAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalAdminPassword;
  });

  it('stores salted one-way hashes and rejects wrong passwords', async () => {
    const first = await hashPassword('temporary-password');
    const second = await hashPassword('temporary-password');
    expect(first).not.toBe(second);
    expect(first).not.toContain('temporary-password');
    expect(await verifyPassword('temporary-password', first)).toBe(true);
    expect(await verifyPassword('wrong-password', first)).toBe(false);
  });

  it('authenticates the environment admin and exposes no credential in the result', async () => {
    const { service, sessions } = setup();
    await expect(service.login({ username: 'admin', password: 'wrong' })).rejects.toMatchObject({ status: 401 });
    const result = await service.login({ username: 'admin', password: 'a-long-admin-password' });
    expect(result.user).toEqual({ role: 'admin', id: null, username: 'admin', mustChangePassword: false });
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(result)).not.toContain('a-long-admin-password');
    expect(sessions.save).toHaveBeenCalledWith(expect.objectContaining({ role: 'admin', moderatorId: null, tokenHash: expect.stringMatching(/^[0-9a-f]{64}$/) }));
  });

  it('requires current password after reset and revokes sessions on reset and deactivation', async () => {
    const { service, moderator, moderators, sessions } = setup();
    moderator.passwordHash = await hashPassword('old-mod-password');
    await expect(service.login({ username: 'mod', password: 'bad-password' })).rejects.toMatchObject({ status: 401 });
    const login = await service.login({ username: 'mod', password: 'old-mod-password' });
    expect(login.user.role).toBe('moderator');
    const reset = await service.resetModeratorPassword('1', { temporaryPassword: 'new-temp-password' });
    expect(reset.mustChangePassword).toBe(true);
    expect(JSON.stringify(reset)).not.toContain('passwordHash');
    expect(sessions.delete).toHaveBeenCalledWith({ moderatorId: '1' });
    await expect(service.login({ username: 'mod', password: 'old-mod-password' })).rejects.toMatchObject({ status: 401 });
    const temporaryLogin = await service.login({ username: 'mod', password: 'new-temp-password' });
    expect(temporaryLogin.user.mustChangePassword).toBe(true);
    await expect(service.changePassword(temporaryLogin.user, { currentPassword: 'wrong', newPassword: 'permanent-password' })).rejects.toMatchObject({ status: 401 });
    const changed = await service.changePassword(temporaryLogin.user, { currentPassword: 'new-temp-password', newPassword: 'permanent-password' });
    expect(changed.user.mustChangePassword).toBe(false);
    expect(changed.token).not.toBe(temporaryLogin.token);
    expect(moderator.sessionVersion).toBe(2);
    expect(await verifyPassword('permanent-password', moderator.passwordHash)).toBe(true);
    await service.updateModerator('1', { active: false });
    expect(moderators.save).toHaveBeenCalled();
    await expect(service.login({ username: 'mod', password: 'permanent-password' })).rejects.toMatchObject({ status: 401 });
  });

  it('checks current moderator state on each request and blocks inactive accounts', async () => {
    const { service, moderator, sessions } = setup();
    const login = await service.login({ username: 'admin', password: 'a-long-admin-password' });
    sessions.findOneBy.mockResolvedValue({ role: 'moderator', moderatorId: '1', version: 0, expiresAt: new Date(Date.now() + 60_000) });
    expect((await service.resolve(`Bearer ${login.token}`)).role).toBe('moderator');
    moderator.active = false;
    await expect(service.resolve(`Bearer ${login.token}`)).rejects.toMatchObject({ status: 401 });
    await expect(service.resolve('Bearer invalid')).rejects.toMatchObject({ status: 401 });
  });

  it('invalidates old moderator sessions after a password change', async () => {
    const { service, moderator, sessions } = setup();
    moderator.passwordHash = await hashPassword('temporary-password');
    moderator.mustChangePassword = true;
    const first = await service.login({ username: 'mod', password: 'temporary-password' });
    const second = await service.login({ username: 'mod', password: 'temporary-password' });
    sessions.findOneBy.mockResolvedValue({ role: 'moderator', moderatorId: '1', version: 0, expiresAt: new Date(Date.now() + 60_000) });
    expect((await service.resolve(`Bearer ${second.token}`)).mustChangePassword).toBe(true);
    const replacement = await service.changePassword(first.user, { currentPassword: 'temporary-password', newPassword: 'permanent-password' });
    await expect(service.resolve(`Bearer ${second.token}`)).rejects.toMatchObject({ status: 401 });
    sessions.findOneBy.mockResolvedValue({ role: 'moderator', moderatorId: '1', version: 1, expiresAt: new Date(Date.now() + 60_000) });
    expect((await service.resolve(`Bearer ${replacement.token}`)).mustChangePassword).toBe(false);
  });

  it('clears admin sessions on startup without storing an admin credential verifier', async () => {
    const { service, sessions } = setup();
    const login = await service.login({ username: 'admin', password: 'a-long-admin-password' });
    const originalHash = (sessions.save.mock.calls[0][0] as { tokenHash: string }).tokenHash;
    let active = true;
    sessions.findOneBy.mockImplementation(async ({ tokenHash }: { tokenHash: string }) => active && tokenHash === originalHash ? { role: 'admin', moderatorId: null, expiresAt: new Date(Date.now() + 60_000) } : null);
    sessions.delete.mockImplementation(async (where: unknown) => { if (typeof where === 'object' && where !== null && 'role' in where && where.role === 'admin') active = false; return { affected: 1 }; });
    expect((await service.resolve(`Bearer ${login.token}`)).role).toBe('admin');
    await service.onModuleInit();
    expect(sessions.delete).toHaveBeenCalledWith({ role: 'admin' });
    process.env.ADMIN_PASSWORD = 'rotated-admin-password';
    await expect(service.resolve(`Bearer ${login.token}`)).rejects.toMatchObject({ status: 401 });
  });
});
