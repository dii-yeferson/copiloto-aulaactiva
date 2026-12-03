import { NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { supabaseConfigured, supabaseRequest } from '@/lib/aulaactiva-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ChatMessage = {
  id: string;
  conversation_id: string;
  question: string;
  answer: string;
  mode: string;
  created_at: string;
};

export async function GET() {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: 'Inicia sesión como administrador.' }, { status: 401 });
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Falta configurar Supabase en Vercel.' }, { status: 503 });
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  try {
    await supabaseRequest(`chat_messages?created_at=lt.${encodeURIComponent(cutoff)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    const chats = await supabaseRequest<ChatMessage[]>(`chat_messages?select=id,conversation_id,question,answer,mode,created_at&created_at=gte.${encodeURIComponent(cutoff)}&order=created_at.desc&limit=200`);
    return NextResponse.json({ chats, retentionDays: 30 });
  } catch {
    return NextResponse.json({ error: 'No se pudo cargar el historial de consultas.' }, { status: 502 });
  }
}

