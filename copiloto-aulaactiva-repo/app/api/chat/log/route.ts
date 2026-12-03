import { NextResponse } from 'next/server';
import { supabaseConfigured, supabaseRequest } from '@/lib/aulaactiva-supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MODES = new Set(['ia', 'predefinida', 'conversacion']);

export async function POST(request: Request) {
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Registro no disponible.' }, { status: 503 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 400 });
  }
  const conversationId = typeof body.conversation_id === 'string' ? body.conversation_id : '';
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const answer = typeof body.answer === 'string' ? body.answer : '';
  const mode = typeof body.mode === 'string' ? body.mode : '';
  if (body.consent !== true) return NextResponse.json({ error: 'Se requiere consentimiento.' }, { status: 400 });
  if (!UUID.test(conversationId) || !question || question.length > 2000 || answer.length > 5000 || !MODES.has(mode)) {
    return NextResponse.json({ error: 'Datos de conversación no válidos.' }, { status: 400 });
  }

  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  try {
    await supabaseRequest(`chat_messages?created_at=lt.${encodeURIComponent(cutoff)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    await supabaseRequest('chat_messages', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ conversation_id: conversationId, question, answer, mode }),
    });
    return NextResponse.json({ saved: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'No se pudo guardar la consulta.' }, { status: 502 });
  }
}

