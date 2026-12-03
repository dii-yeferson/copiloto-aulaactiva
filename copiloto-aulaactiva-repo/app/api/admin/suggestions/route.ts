import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { supabaseConfigured, supabaseRequest } from '@/lib/aulaactiva-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Suggestion = {
  id: string;
  question: string;
  query_id: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};

function noAccess() {
  return NextResponse.json({ error: 'Inicia sesión como administrador.' }, { status: 401 });
}

export async function GET() {
  if (!(await isAdminAuthenticated())) return noAccess();
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Falta configurar Supabase en Vercel.' }, { status: 503 });
  try {
    const rows = await supabaseRequest<Suggestion[]>('chat_suggestions?select=id,question,query_id,is_active,sort_order,created_at&order=sort_order.asc,created_at.asc');
    return NextResponse.json({ suggestions: rows });
  } catch {
    return NextResponse.json({ error: 'No se pudieron cargar las sugerencias.' }, { status: 502 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) return noAccess();
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Falta configurar Supabase en Vercel.' }, { status: 503 });
  try {
    const body = await request.json() as { question?: unknown };
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (question.length < 4 || question.length > 280) {
      return NextResponse.json({ error: 'La sugerencia debe tener entre 4 y 280 caracteres.' }, { status: 400 });
    }
    const rows = await supabaseRequest<Suggestion[]>('chat_suggestions?select=id,question,query_id,is_active,sort_order,created_at', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ question, query_id: null, is_active: true, sort_order: Math.floor(Date.now() / 1000) }),
    });
    return NextResponse.json({ suggestion: rows[0] }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'No se pudo guardar la sugerencia.' }, { status: 502 });
  }
}

