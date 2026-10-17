import { randomBytes, scrypt as callbackScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { BadRequestException } from '@nestjs/common';

const scrypt = promisify(callbackScrypt);
const KEY_LENGTH = 64;

export function assertPassword(value: unknown, field = 'password'): asserts value is string {
  if (typeof value !== 'string' || value.length < 12 || value.length > 256) {
    throw new BadRequestException(`${field} must be 12 to 256 characters`);
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(32);
  const hash = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !/^[0-9a-f]{64}$/.test(parts[1]) || !/^[0-9a-f]{128}$/.test(parts[2])) {
    return false;
  }
  const actual = (await scrypt(password, Buffer.from(parts[1], 'hex'), KEY_LENGTH)) as Buffer;
  return timingSafeEqual(actual, Buffer.from(parts[2], 'hex'));
}
