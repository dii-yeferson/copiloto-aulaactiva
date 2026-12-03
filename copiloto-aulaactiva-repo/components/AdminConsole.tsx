'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';

type Suggestion = {
  id: string;
  question: string;
  query_id: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
};
type ChatMessage = {
  id: string;
  conversation_id: string;
  question: string;
  answer: string;
  mode: string;
  created_at: string;
};
type AuthState = { configured: boolean; authenticated: boolean };

async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'No se pudo completar la acción.');
  return body as T;
}

function fecha(valor: string) {
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(valor));
}

export default function AdminConsole() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [comprobando, setComprobando] = useState(true);
  const [password, setPassword] = useState('');
  const [sugerencias, setSugerencias] = useState<Suggestion[]>([]);
  const [mensajes, setMensajes] = useState<ChatMessage[]>([]);
  const [ia, setIa] = useState<{ ia_disponible?: boolean; modelo?: string } | null>(null);
  const [borrador, setBorrador] = useState('');
  const [editando, setEditando] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const [preguntas, chats, estadoIa] = await Promise.all([
        fetch('/api/admin/suggestions', { cache: 'no-store' }).then(readJson<{ suggestions: Suggestion[] }>),
        fetch('/api/admin/chats', { cache: 'no-store' }).then(readJson<{ chats: ChatMessage[] }>),
        fetch('/api/py/modo', { cache: 'no-store' }).then((r) => r.ok ? r.json() : null),
      ]);
      setSugerencias(preguntas.suggestions || []);
      setMensajes(chats.chats || []);
      setIa(estadoIa);
    } catch (e) {
      setError((e as Error).message || 'No se pudieron cargar los datos del panel.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then(readJson<AuthState>)
      .then((state) => { if (activo) setAuth(state); })
      .catch(() => { if (activo) setError('No se pudo comprobar el acceso. Recarga la página.'); })
      .finally(() => { if (activo) setComprobando(false); });
    return () => { activo = false; };
  }, []);

  useEffect(() => {
    if (auth?.authenticated) void cargarDatos();
  }, [auth?.authenticated, cargarDatos]);

  const iniciarSesion = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setError('');
    setAviso('');
    try {
      const response = await fetch('/api/admin/auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
      });
      await readJson(response);
      setPassword('');
      setAuth({ configured: true, authenticated: true });
    } catch (e) {
      setError((e as Error).message || 'No se pudo iniciar sesión.');
    }
  };

  const salir = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuth((state) => state ? { ...state, authenticated: false } : state);
    setSugerencias([]);
    setMensajes([]);
  };

  const agregarSugerencia = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setError('');
    try {
      await readJson(await fetch('/api/admin/suggestions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: borrador }),
      }));
      setBorrador('');
      setAviso('Sugerencia añadida al chat.');
      await cargarDatos();
    } catch (e) { setError((e as Error).message); }
  };

  const actualizarSugerencia = async (id: string, cambios: Partial<Pick<Suggestion, 'question' | 'is_active' | 'sort_order'>>) => {
    setError('');
    try {
      await readJson(await fetch(`/api/admin/suggestions/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cambios),
      }));
      setAviso('Cambios guardados.');
      await cargarDatos();
    } catch (e) { setError((e as Error).message); }
  };

  const eliminarSugerencia = async (id: string) => {
    if (!window.confirm('¿Eliminar esta sugerencia del chat?')) return;
    setError('');
    try {
      await readJson(await fetch(`/api/admin/suggestions/${id}`, { method: 'DELETE' }));
      setAviso('Sugerencia eliminada.');
      await cargarDatos();
    } catch (e) { setError((e as Error).message); }
  };

  const moverSugerencia = async (index: number, direccion: -1 | 1) => {
    const destino = index + direccion;
    if (destino < 0 || destino >= sugerencias.length) return;
    const actual = sugerencias[index];
    const otra = sugerencias[destino];
    setError('');
    try {
      await Promise.all([
        readJson(await fetch(`/api/admin/suggestions/${actual.id}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sort_order: otra.sort_order }),
        })),
        readJson(await fetch(`/api/admin/suggestions/${otra.id}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sort_order: actual.sort_order }),
        })),
      ]);
      await cargarDatos();
    } catch (e) { setError((e as Error).message); }
  };

  if (comprobando) return <div className="mx-auto max-w-5xl py-24 text-center text-sm text-slate-400">Comprobando acceso…</div>;

  if (!auth?.configured) {
    return (
      <main className="mx-auto max-w-xl py-12">
        <section className="rounded-3xl border border-white/10 bg-[#111018] p-7 shadow-2xl sm:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">AulaActiva · Administración</span>
          <h1 className="mt-3 text-2xl font-semibold text-white">Falta preparar el acceso privado</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">Añade estas variables como secretos en Vercel y vuelve a desplegar. No las pegues en el chat ni en GitHub.</p>
          <ul className="mt-5 space-y-2 rounded-2xl border border-white/10 bg-black/20 p-4 font-mono text-xs text-violet-100">
            <li>ADMIN_PASSWORD</li>
            <li>ADMIN_SESSION_SECRET</li>
            <li>SUPABASE_SERVICE_ROLE_KEY</li>
          </ul>
          <p className="mt-4 text-xs text-slate-500">La URL de base ya está asociada al proyecto separado de AulaActiva. La clave de NVIDIA permanece en el servidor.</p>
        </section>
      </main>
    );
  }

  if (!auth.authenticated) {
    return (
      <main className="mx-auto max-w-md py-14">
        <form onSubmit={iniciarSesion} className="rounded-3xl border border-white/10 bg-[#111018] p-7 shadow-2xl sm:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">AulaActiva · Espacio privado</span>
          <h1 className="mt-3 text-2xl font-semibold text-white">Panel de administración</h1>
          <p className="mt-2 text-sm text-slate-400">Ingresa la contraseña de administrador para continuar.</p>
          <label htmlFor="admin-password" className="mt-6 block text-xs font-medium text-slate-300">Contraseña</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-violet-300/50" required />
          <button className="mt-4 w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-4 py-3 text-sm font-semibold text-white hover:brightness-110">Entrar al panel</button>
          {error && <p role="alert" className="mt-4 rounded-xl border border-red-300/20 bg-red-300/5 p-3 text-sm text-red-100">{error}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 py-5">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-white/10 bg-[#111018] p-6 sm:p-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">AulaActiva · Solo administrador</span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Centro de control</h1>
          <p className="mt-2 text-sm text-slate-400">Gestiona sugerencias y revisa las consultas compartidas con consentimiento.</p>
        </div>
        <button type="button" onClick={() => void salir()} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white">Cerrar sesión</button>
      </header>

      {(error || aviso) && <p role={error ? 'alert' : 'status'} className={'rounded-xl border p-3 text-sm ' + (error ? 'border-red-300/20 bg-red-300/5 text-red-100' : 'border-emerald-300/20 bg-emerald-300/5 text-emerald-100')}>{error || aviso}</p>}

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#111018] p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Asistente NVIDIA</p>
          <p className="mt-2 text-lg font-semibold text-white">{ia?.ia_disponible ? 'Conectado' : 'Sin configurar'}</p>
          <p className="mt-1 text-xs text-slate-400">{ia?.ia_disponible ? ia.modelo || 'Modelo del servidor' : 'Revisa LLM_API_KEY y LLM_PROVEEDOR en Vercel.'}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#111018] p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Sugerencias</p>
          <p className="mt-2 text-lg font-semibold text-white">{sugerencias.filter((s) => s.is_active).length} activas</p>
          <p className="mt-1 text-xs text-slate-400">El público solo ve las que están activadas.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#111018] p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Registro consentido</p>
          <p className="mt-2 text-lg font-semibold text-white">{mensajes.length} consultas</p>
          <p className="mt-1 text-xs text-slate-400">Hasta 30 días · sin nombre ni dirección IP.</p>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-3xl border border-white/10 bg-[#111018] p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-white">Preguntas sugeridas</h2>
            <p className="mt-1 text-xs text-slate-400">Las nuevas preguntas libres usan la conexión de IA configurada en Vercel.</p>
          </div>
          <form onSubmit={agregarSugerencia} className="mt-4 flex gap-2">
            <input value={borrador} onChange={(e) => setBorrador(e.target.value)} maxLength={280} placeholder="Añadir una pregunta…" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-300/40" />
            <button disabled={borrador.trim().length < 4 || cargando} className="rounded-xl bg-violet-500/20 px-4 text-sm font-medium text-violet-100 transition hover:bg-violet-500/30 disabled:opacity-40">Añadir</button>
          </form>

          <div className="mt-4 space-y-2">
            {sugerencias.map((sugerencia, index) => (
              <article key={sugerencia.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5">
                {editando === sugerencia.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); void actualizarSugerencia(sugerencia.id, { question: textoEdicion }).then(() => setEditando(null)); }} className="space-y-2">
                    <textarea value={textoEdicion} onChange={(e) => setTextoEdicion(e.target.value)} maxLength={280} rows={2} className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white outline-none focus:border-violet-300/40" />
                    <div className="flex gap-2"><button className="rounded-lg bg-violet-500/20 px-3 py-2 text-xs text-violet-100">Guardar</button><button type="button" onClick={() => setEditando(null)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-400">Cancelar</button></div>
                  </form>
                ) : (
                  <>
                    <p className="text-sm leading-relaxed text-slate-200">{sugerencia.question}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className={'rounded-full px-2.5 py-1 text-[10px] ' + (sugerencia.is_active ? 'bg-emerald-300/10 text-emerald-200' : 'bg-white/5 text-slate-500')}>{sugerencia.is_active ? 'Visible en el chat' : 'Pausada'}</span>
                      <div className="flex items-center gap-1">
                        <button type="button" disabled={index === 0} onClick={() => void moverSugerencia(index, -1)} className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-white/5 disabled:opacity-30" aria-label="Mover sugerencia arriba">↑</button>
                        <button type="button" disabled={index === sugerencias.length - 1} onClick={() => void moverSugerencia(index, 1)} className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-white/5 disabled:opacity-30" aria-label="Mover sugerencia abajo">↓</button>
                        <button type="button" onClick={() => { setEditando(sugerencia.id); setTextoEdicion(sugerencia.question); }} className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-white/5 hover:text-white">Editar</button>
                        <button type="button" onClick={() => void actualizarSugerencia(sugerencia.id, { is_active: !sugerencia.is_active })} className="rounded-lg px-2 py-1.5 text-xs text-violet-200 hover:bg-violet-300/10">{sugerencia.is_active ? 'Pausar' : 'Activar'}</button>
                        <button type="button" onClick={() => void eliminarSugerencia(sugerencia.id)} className="rounded-lg px-2 py-1.5 text-xs text-red-200/80 hover:bg-red-300/10">Eliminar</button>
                      </div>
                    </div>
                  </>
                )}
              </article>
            ))}
            {!sugerencias.length && <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">No hay sugerencias todavía.</p>}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#111018] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-lg font-semibold text-white">Preguntas de usuarios</h2><p className="mt-1 text-xs text-slate-400">Solo aparecen si activaron voluntariamente el registro en el chat.</p></div>
            <button type="button" onClick={() => void cargarDatos()} disabled={cargando} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50">{cargando ? 'Actualizando…' : 'Actualizar'}</button>
          </div>
          <p className="mt-3 rounded-xl border border-violet-300/10 bg-violet-300/[0.04] p-3 text-[11px] leading-relaxed text-slate-400">Las consultas se eliminan al cumplir 30 días. No se guardan nombres ni direcciones IP. La clave de NVIDIA no se muestra ni se edita desde este panel.</p>
          <div className="mt-4 space-y-3">
            {mensajes.map((mensaje) => (
              <article key={mensaje.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500"><time dateTime={mensaje.created_at}>{fecha(mensaje.created_at)}</time><span className="rounded-full border border-white/10 px-2 py-0.5">{mensaje.mode === 'predefinida' ? 'Sugerida' : mensaje.mode === 'conversacion' ? 'Conversación' : 'IA'}</span></div>
                <p className="mt-3 text-sm font-medium text-white">{mensaje.question}</p>
                {mensaje.answer && <details className="mt-2"><summary className="cursor-pointer text-xs text-violet-200/80">Ver respuesta</summary><p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">{mensaje.answer}</p></details>}
              </article>
            ))}
            {!mensajes.length && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">Todavía no hay preguntas consentidas.</p>}
          </div>
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-slate-600">
        <span>Acceso privado protegido por sesión de administrador.</span>
        <a href="/pregunta" className="text-slate-400 hover:text-white">Volver al chat</a>
      </footer>
    </main>
  );
}

