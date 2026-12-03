const AULAACTIVA_SUPABASE_URL = 'https://joounvcfnncpxlurnlbb.supabase.co';

function getServerKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
}

export function supabaseConfigured() {
  return Boolean(getServerKey());
}

export async function supabaseRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = getServerKey();
  if (!key) throw new Error('Supabase server key is not configured.');

  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  headers.set('Authorization', `Bearer ${key}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${AULAACTIVA_SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
  const raw = await response.text();
  if (!response.ok) {
    // Do not include response bodies: a gateway response can contain project details.
    throw new Error(`Supabase request failed (${response.status}).`);
  }
  if (!raw) return undefined as T;
  return JSON.parse(raw) as T;
}

