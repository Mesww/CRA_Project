import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthSession } from './entities/auth-session.entity.js';
import { Moderator } from './entities/moderator.entity.js';
import { assertPassword, hashPassword, verifyPassword } from './password.js';
import type { RequestPrincipal } from './auth.types.js';

const SESSION_MS = 12 * 60 * 60 * 1000;
const MAX_ID = '9223372036854775807';

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function plainObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('body must be a JSON object');
  return body as Record<string, unknown>;
}

function fields(body: Record<string, unknown>, allowed: string[]): void {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) throw new BadRequestException(`Unknown field: ${key}`);
  }
}

function username(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9._-]{3,100}$/.test(value)) {
    throw new BadRequestException('username must be 3 to 100 letters, numbers, dots, underscores, or hyphens');
  }
  return value;
}

function id(value: string): string {
  if (!/^[1-9]\d*$/.test(value) || value.length > MAX_ID.length || (value.length === MAX_ID.length && value > MAX_ID)) {
    throw new BadRequestException('id must be a positive decimal integer');
  }
  return value;
}

function account(moderator: Moderator) {
  return {
    id: moderator.id,
    username: moderator.username,
    active: moderator.active,
    mustChangePassword: moderator.mustChangePassword,
    createdAt: moderator.createdAt,
    updatedAt: moderator.updatedAt,
  };
}

function equalSecrets(a: string, b: string): boolean {
  const first = createHash('sha256').update(a).digest();
  const second = createHash('sha256').update(b).digest();
  return timingSafeEqual(first, second) && a.length === b.length;
}

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectRepository(Moderator) private readonly moderators: Repository<Moderator>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
  ) {}

  async onModuleInit(): Promise<void> {
    // Environment credentials are read at startup. Expire admin sessions on
    // each startup so replacing those credentials also revokes prior access.
    await this.sessions.delete({ role: 'admin' });
  }

  async login(body: unknown): Promise<{ token: string; user: RequestPrincipal }> {
    const input = plainObject(body);
    fields(input, ['username', 'password']);
    if (typeof input.username !== 'string' || typeof input.password !== 'string' || input.password.length > 256) {
      throw new UnauthorizedException('Invalid username or password');
    }
    const adminUsername = process.env.ADMIN_USERNAME!;
    let principal: RequestPrincipal;
    let moderatorSessionVersion = 0;
    if (input.username === adminUsername) {
      if (!equalSecrets(input.password, process.env.ADMIN_PASSWORD!)) throw new UnauthorizedException('Invalid username or password');
      principal = { role: 'admin', id: null, username: adminUsername, mustChangePassword: false };
    } else {
      const moderator = await this.moderators.findOne({
        where: { username: input.username },
        select: { id: true, username: true, passwordHash: true, active: true, mustChangePassword: true, sessionVersion: true },
      });
      if (!moderator || !moderator.active || !(await verifyPassword(input.password, moderator.passwordHash))) {
        throw new UnauthorizedException('Invalid username or password');
      }
      principal = { role: 'moderator', id: moderator.id, username: moderator.username, mustChangePassword: moderator.mustChangePassword };
      moderatorSessionVersion = moderator.sessionVersion;
    }
    const token = randomBytes(32).toString('base64url');
    await this.sessions.save(this.sessions.create({ tokenHash: tokenHash(token), role: principal.role, moderatorId: principal.id, version: principal.role === 'moderator' ? moderatorSessionVersion : 0, expiresAt: new Date(Date.now() + SESSION_MS) }));
    return { token, user: principal };
  }

  async resolve(authorization: string | undefined): Promise<RequestPrincipal> {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization ?? '');
    if (!match) throw new UnauthorizedException();
    const session = await this.sessions.findOneBy({ tokenHash: tokenHash(match[1]) });
    if (!session || session.expiresAt.getTime() <= Date.now()) throw new UnauthorizedException();
    if (session.role === 'admin') {
      return { role: 'admin', id: null, username: process.env.ADMIN_USERNAME!, mustChangePassword: false };
    }
    if (!session.moderatorId) throw new UnauthorizedException();
    const moderator = await this.moderators.findOneBy({ id: session.moderatorId });
    if (!moderator || !moderator.active || session.version !== moderator.sessionVersion) throw new UnauthorizedException();
    return { role: 'moderator', id: moderator.id, username: moderator.username, mustChangePassword: moderator.mustChangePassword };
  }

  async logout(authorization: string | undefined): Promise<void> {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization ?? '');
    if (!match) throw new UnauthorizedException();
    await this.sessions.delete(tokenHash(match[1]));
  }

  async changePassword(principal: RequestPrincipal, body: unknown): Promise<{ token: string; user: RequestPrincipal }> {
    if (principal.role !== 'moderator' || !principal.id) throw new ForbiddenException('Only moderators can change their password here');
    const input = plainObject(body);
    fields(input, ['currentPassword', 'newPassword']);
    if (typeof input.currentPassword !== 'string') throw new BadRequestException('currentPassword is required');
    assertPassword(input.newPassword, 'newPassword');
    const moderator = await this.moderators.findOne({ where: { id: principal.id }, select: { id: true, username: true, passwordHash: true, active: true, mustChangePassword: true, sessionVersion: true } });
    if (!moderator || !moderator.active) throw new UnauthorizedException();
    if (!(await verifyPassword(input.currentPassword, moderator.passwordHash))) throw new UnauthorizedException('Current password is incorrect');
    if (input.currentPassword === input.newPassword) throw new BadRequestException('newPassword must differ from currentPassword');
    const passwordHash = await hashPassword(input.newPassword);
    const result = await this.moderators.update(
      { id: moderator.id, passwordHash: moderator.passwordHash, sessionVersion: moderator.sessionVersion },
      { passwordHash, mustChangePassword: false, sessionVersion: () => 'session_version + 1' },
    );
    if (!result.affected) throw new ConflictException('Password changed concurrently; sign in again');
    await this.sessions.delete({ moderatorId: moderator.id });
    const token = randomBytes(32).toString('base64url');
    await this.sessions.save(this.sessions.create({ tokenHash: tokenHash(token), role: 'moderator', moderatorId: moderator.id, version: moderator.sessionVersion + 1, expiresAt: new Date(Date.now() + SESSION_MS) }));
    return { token, user: { role: 'moderator', id: moderator.id, username: moderator.username, mustChangePassword: false } };
  }

  async listModerators() {
    return (await this.moderators.find({ order: { id: 'ASC' } })).map(account);
  }

  async createModerator(body: unknown) {
    const input = plainObject(body);
    fields(input, ['username', 'temporaryPassword']);
    const name = username(input.username);
    if (name === process.env.ADMIN_USERNAME) throw new ConflictException('username is unavailable');
    assertPassword(input.temporaryPassword, 'temporaryPassword');
    const moderator = this.moderators.create({ username: name, passwordHash: await hashPassword(input.temporaryPassword), active: true, mustChangePassword: true, sessionVersion: 0 });
    try {
      return account(await this.moderators.save(moderator));
    } catch (error) {
      this.handleUnique(error);
    }
  }

  async updateModerator(rawId: string, body: unknown) {
    const input = plainObject(body);
    fields(input, ['username', 'active']);
    if (Object.keys(input).length === 0) throw new BadRequestException('PATCH body must contain at least one field');
    const moderator = await this.moderators.findOneBy({ id: id(rawId) });
    if (!moderator) throw new NotFoundException('Moderator was not found');
    if ('username' in input) {
      const name = username(input.username);
      if (name === process.env.ADMIN_USERNAME) throw new ConflictException('username is unavailable');
      moderator.username = name;
    }
    if ('active' in input) {
      if (typeof input.active !== 'boolean') throw new BadRequestException('active must be a boolean');
      moderator.active = input.active;
      if (!input.active) moderator.sessionVersion += 1;
    }
    try {
      const saved = await this.moderators.save(moderator);
      if (!saved.active) await this.sessions.delete({ moderatorId: saved.id });
      return account(saved);
    } catch (error) {
      this.handleUnique(error);
    }
  }

  async resetModeratorPassword(rawId: string, body: unknown) {
    const input = plainObject(body);
    fields(input, ['temporaryPassword']);
    assertPassword(input.temporaryPassword, 'temporaryPassword');
    const moderator = await this.moderators.findOneBy({ id: id(rawId) });
    if (!moderator) throw new NotFoundException('Moderator was not found');
    const result = await this.moderators.update({ id: moderator.id }, { passwordHash: await hashPassword(input.temporaryPassword), mustChangePassword: true, sessionVersion: () => 'session_version + 1' });
    if (!result.affected) throw new NotFoundException('Moderator was not found');
    await this.sessions.delete({ moderatorId: moderator.id });
    return account((await this.moderators.findOneBy({ id: moderator.id }))!);
  }

  private handleUnique(error: unknown): never {
    const candidate = error as { code?: string; driverError?: { code?: string } };
    if (candidate.code === '23505' || candidate.driverError?.code === '23505') throw new ConflictException('username is unavailable');
    throw error;
  }
}
