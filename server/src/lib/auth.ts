// Lightweight auth for the prototype: scrypt password hashing, HMAC-signed
// bearer tokens, and OTP generation. Not a substitute for a hardened identity
// provider, but real (hashed passwords, signed tokens, verified OTP) — no mocks.
import crypto from 'node:crypto';
import type { Request } from 'express';
import { prisma } from './db';
import { getDemoUser } from './facility';

const AUTH_SECRET = process.env.AUTH_SECRET ?? 'yaser-dev-secret-change-me';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 32).toString('hex');
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(candidate, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function genToken(userId: string): string {
  const payload = Buffer.from(userId).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function parseToken(token: string): string | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

export function genOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/** Resolve the authenticated user from the bearer token, else the demo user. */
export async function getCurrentUser(req: Request) {
  const auth = req.header('authorization');
  if (auth?.startsWith('Bearer ')) {
    const userId = parseToken(auth.slice(7));
    if (userId) {
      const u = await prisma.user.findUnique({ where: { id: userId } });
      if (u) return u;
    }
  }
  return getDemoUser();
}

function tokenId(req: Request): string | null {
  const auth = req.header('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  return parseToken(auth.slice(7));
}

/** Resolve the authenticated merchant (token id space is disjoint from users). */
export async function getCurrentMerchant(req: Request) {
  const id = tokenId(req);
  if (!id) return null;
  return prisma.merchant.findUnique({ where: { id }, include: { vendor: true } });
}

/** Resolve the authenticated admin. */
export async function getCurrentAdmin(req: Request) {
  const id = tokenId(req);
  if (!id) return null;
  return prisma.admin.findUnique({ where: { id } });
}
