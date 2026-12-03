import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const ADMIN_COOKIE = 'aulaactiva_admin_session';
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60;

export function adminAuthConfigured() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(
    email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    && process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 16
    && process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 32,
  );
}

function secureEqual(left: string, right: string) {
  const a = createHash('sha256').update(left).digest();
  const b = createHash('sha256').update(right).digest();
  return timingSafeEqual(a, b);
}

export function checkAdminPassword(value: string) {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected && value && secureEqual(value, expected));
}

export function checkAdminCredentials(email: string, password: string) {
  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const submittedEmail = email.trim().toLowerCase();
  return Boolean(
    expectedEmail
    && submittedEmail
    && secureEqual(submittedEmail, expectedEmail)
    && checkAdminPassword(password),
  );
}

export function createAdminSession() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('Admin session secret is not configured.');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({ issuedAt: now, expiresAt: now + ADMIN_SESSION_SECONDS })).toString('base64url');
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function validSession(value: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) return false;
  const [payload, signature, extra] = value.split('.');
  if (!payload || !signature || extra) return false;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  if (!secureEqual(signature, expected)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { expiresAt?: number };
    return typeof decoded.expiresAt === 'number' && decoded.expiresAt > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated() {
  const store = await cookies();
  const session = store.get(ADMIN_COOKIE)?.value;
  return Boolean(session && validSession(session));
}

