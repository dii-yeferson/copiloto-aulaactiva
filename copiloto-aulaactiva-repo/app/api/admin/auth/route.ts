import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  ADMIN_SESSION_SECONDS,
  adminAuthConfigured,
  checkAdminCredentials,
  createAdminSession,
  isAdminAuthenticated,
} from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ configured: adminAuthConfigured(), authenticated: await isAdminAuthenticated() });
}

export async function POST(request: Request) {
  if (!adminAuthConfigured()) {
    return NextResponse.json({ error: 'El acceso de administrador todavía no está configurado en Vercel.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 400 });
  }
  const email = body && typeof body === 'object' && 'email' in body && typeof body.email === 'string'
    ? body.email.slice(0, 320)
    : '';
  const password = body && typeof body === 'object' && 'password' in body && typeof body.password === 'string'
    ? body.password.slice(0, 512)
    : '';
  if (!checkAdminCredentials(email, password)) {
    return NextResponse.json({ error: 'El correo o la contraseña no son correctos.' }, { status: 401 });
  }

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(ADMIN_COOKIE, createAdminSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: ADMIN_SESSION_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return response;
}

