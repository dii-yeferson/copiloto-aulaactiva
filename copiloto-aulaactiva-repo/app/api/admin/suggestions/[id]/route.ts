import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { supabaseConfigured, supabaseRequest } from '@/lib/aulaactiva-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Suggestion = { id: string };
type Context = { params: { id: string } };

function noAccess() {
  return NextResponse.json({ error: 'Inicia sesión como administrador.' }, { status: 401 });
}

function validId(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export async function PATCH(request: Request, { params }: Context) {
  if (!(await isAdminAuthenticated())) return noAccess();
  if (!validId(params.id)) return NextResponse.json({ error: 'Sugerencia no válida.' }, { status: 400 });
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Falta configurar Supabase en Vercel.' }, { status: 503 });

  let body: { question?: unknown; is_active?: unknown; sort_order?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 400 });
  }
  const update: Record<string, string | boolean | number | null> = { updated_at: new Date().toISOString() };
  if ('question' in body) {
    if (typeof body.question !== 'string' || body.question.trim().length < 4 || body.question.trim().length > 280) {
      return NextResponse.json({ error: 'La sugerencia debe tener entre 4 y 280 caracteres.' }, { status: 400 });
    }
    update.question = body.question.trim();
    // A changed label is now a custom prompt and should be answered by NVIDIA,
    // not run against the old predefined SQL attached to this suggestion.
    update.query_id = null;
  }
  if ('is_active' in body) {
    if (typeof body.is_active !== 'boolean') return NextResponse.json({ error: 'Estado no válido.' }, { status: 400 });
    update.is_active = body.is_active;
  }
  if ('sort_order' in body) {
    if (typeof body.sort_order !== 'number' || !Number.isInteger(body.sort_order) || Math.abs(body.sort_order) > 1000000) {
      return NextResponse.json({ error: 'Orden no válido.' }, { status: 400 });
    }
    update.sort_order = body.sort_order;
  }
  if (Object.keys(update).length === 1) return NextResponse.json({ error: 'No hay cambios para guardar.' }, { status: 400 });

  try {
    const rows = await supabaseRequest<Suggestion[]>(`chat_suggestions?id=eq.${encodeURIComponent(params.id)}&select=id`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(update),
    });
    if (!rows.length) return NextResponse.json({ error: 'No se encontró esa sugerencia.' }, { status: 404 });
    return NextResponse.json({ saved: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo actualizar la sugerencia.' }, { status: 502 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  if (!(await isAdminAuthenticated())) return noAccess();
  if (!validId(params.id)) return NextResponse.json({ error: 'Sugerencia no válida.' }, { status: 400 });
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Falta configurar Supabase en Vercel.' }, { status: 503 });
  try {
    const rows = await supabaseRequest<Suggestion[]>(`chat_suggestions?id=eq.${encodeURIComponent(params.id)}&select=id`, {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' },
    });
    if (!rows.length) return NextResponse.json({ error: 'No se encontró esa sugerencia.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: 'No se pudo eliminar la sugerencia.' }, { status: 502 });
  }
}

