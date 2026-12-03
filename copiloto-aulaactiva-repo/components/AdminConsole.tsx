'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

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
  const [email, setEmail] = useState('');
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
  const [filtroChat, setFiltroChat] = useState('');

  const conversaciones = useMemo(() => {
    const grupos = new Map<string, ChatMessage[]>();
    for (const mensaje of mensajes) {
      const lista = grupos.get(mensaje.conversation_id) || [];
      lista.push(mensaje);
      grupos.set(mensaje.conversation_id, lista);
    }
    return [...grupos.entries()].map(([id, items]) => ({
      id,
      mensajes: items.sort((a, b) => a.created_at.localeCompare(b.created_at)),
    })).sort((a, b) => b.mensajes.at(-1)!.created_at.localeCompare(a.mensajes.at(-1)!.created_at));
  }, [mensajes]);

  const conversacionesVisibles = useMemo(() => {
    const filtro = filtroChat.trim().toLocaleLowerCase('es-PE');
    if (!filtro) return conversaciones;
    return conversaciones.filter((conversacion) => conversacion.mensajes.some((mensaje) =>
      `${mensaje.question} ${mensaje.answer}`.toLocaleLowerCase('es-PE').includes(filtro)));
  }, [conversaciones, filtroChat]);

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
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
      });
      await readJson(response);
      setEmail('');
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
        <section className="vidrio rounded-3xl p-7 shadow-2xl sm:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">AulaActiva · Administración</span>
          <h1 className="mt-3 text-2xl font-semibold text-white">Panel temporalmente cerrado</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">La administración debe completar la configuración segura del servidor en Vercel. Cuando esté lista, esta pantalla mostrará el acceso privado.</p>
          <p className="mt-5 rounded-2xl border border-white/[0.08] bg-black/15 p-4 text-xs leading-relaxed text-slate-400">Por seguridad, esta pantalla no revela nombres de variables, contraseñas ni claves de servicio.</p>
        </section>
      </main>
    );
  }

  if (!auth.authenticated) {
    return (
      <main className="mx-auto max-w-md py-14">
        <form onSubmit={iniciarSesion} className="vidrio rounded-3xl p-7 shadow-2xl sm:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">AulaActiva · Espacio privado</span>
          <h1 className="mt-3 text-2xl font-semibold text-white">Panel de administración</h1>
          <p className="mt-2 text-sm text-slate-400">Ingresa tu correo autorizado y la contraseña de administrador.</p>
          <label htmlFor="admin-email" className="mt-6 block text-xs font-medium text-slate-300">Correo administrador</label>
          <input id="admin-email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-violet-300/50" required />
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
      <header className="flex flex-wrap items-end justify-between gap-4 vidrio rounded-3xl p-6 sm:p-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-200">AulaActiva · Solo administrador</span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Centro de control</h1>
          <p className="mt-2 text-sm text-slate-400">Gestiona sugerencias y revisa las consultas compartidas con consentimiento.</p>
        </div>
        <button type="button" onClick={() => void salir()} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-white">Cerrar sesión</button>
      </header>

      {(error || aviso) && <p role={error ? 'alert' : 'status'} className={'rounded-xl border p-3 text-sm ' + (error ? 'border-red-300/20 bg-red-300/5 text-red-100' : 'border-emerald-300/20 bg-emerald-300/5 text-emerald-100')}>{error || aviso}</p>}

      <section className="grid gap-4 md:grid-cols-3">
        <div className="vidrio rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Asistente NVIDIA</p>
          <p className="mt-2 text-lg font-semibold text-white">{ia?.ia_disponible ? 'Conectado' : 'Sin configurar'}</p>
          <p className="mt-1 text-xs text-slate-400">{ia?.ia_disponible ? ia.modelo || 'Modelo del servidor' : 'La conexión requiere revisión de configuración del servidor.'}</p>
        </div>
        <div className="vidrio rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Sugerencias</p>
          <p className="mt-2 text-lg font-semibold text-white">{sugerencias.filter((s) => s.is_active).length} activas</p>
          <p className="mt-1 text-xs text-slate-400">El público solo ve las que están activadas.</p>
        </div>
        <div className="vidrio rounded-2xl p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Registro consentido</p>
          <p className="mt-2 text-lg font-semibold text-white">{conversaciones.length} conversaciones</p>
          <p className="mt-1 text-xs text-slate-400">{mensajes.length} consultas recientes · tope de 200.</p>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="vidrio rounded-3xl p-5 sm:p-6">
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

        <section className="vidrio rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-lg font-semibold text-white">Historial compartido</h2><p className="mt-1 text-xs text-slate-400">Conversaciones agrupadas · solo con consentimiento.</p></div>
            <button type="button" onClick={() => void cargarDatos()} disabled={cargando} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-50">{cargando ? 'Actualizando…' : 'Actualizar'}</button>
          </div>
          <p className="mt-3 rounded-xl border border-violet-200/10 bg-violet-300/[0.04] p-3 text-[11px] leading-relaxed text-slate-400">Se elimina a los 30 días. El panel carga hasta 200 consultas recientes. No guarda nombres ni direcciones IP; la clave NVIDIA no se muestra ni se modifica aquí.</p>
          <label htmlFor="filtro-conversaciones" className="sr-only">Buscar en el historial compartido</label>
          <input id="filtro-conversaciones" value={filtroChat} onChange={(evento) => setFiltroChat(evento.target.value)} placeholder="Buscar en preguntas y respuestas…" className="mt-3 w-full rounded-xl border border-white/[0.09] bg-black/20 px-3 py-2.5 text-xs text-white outline-none placeholder:text-slate-600 focus:border-violet-200/25" />
          <div className="mt-4 space-y-3">
            {conversacionesVisibles.map((conversacion) => {
              const primeraPregunta = conversacion.mensajes.find((mensaje) => mensaje.question)?.question || 'Conversación';
              const ultimaFecha = conversacion.mensajes.at(-1)?.created_at || '';
              return (
                <details key={conversacion.id} className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                  <summary className="cursor-pointer list-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-xs font-medium leading-relaxed text-slate-200">{primeraPregunta}</p>
                        <p className="mt-1.5 text-[10px] text-slate-500">{ultimaFecha ? fecha(ultimaFecha) : 'Fecha no disponible'} · {conversacion.mensajes.length} preguntas</p>
                      </div>
                      <span aria-hidden="true" className="shrink-0 text-xs text-violet-200 transition group-open:rotate-180">⌄</span>
                    </div>
                  </summary>
                  <div className="mt-3 space-y-2 border-t border-white/[0.07] pt-3">
                    {conversacion.mensajes.map((mensaje) => (
                      <article key={mensaje.id} className="rounded-xl border border-white/[0.06] bg-black/15 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500"><time dateTime={mensaje.created_at}>{fecha(mensaje.created_at)}</time><span>{mensaje.mode === 'predefinida' ? 'Consulta guiada' : mensaje.mode === 'conversacion' ? 'Conversación' : 'Asistente IA'}</span></div>
                        <p className="mt-2 text-xs font-medium text-white">{mensaje.question}</p>
                        {mensaje.answer && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">{mensaje.answer}</p>}
                      </article>
                    ))}
                  </div>
                </details>
              );
            })}
            {!conversacionesVisibles.length && <p className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-slate-500">{filtroChat ? 'No hay coincidencias en el historial.' : 'Todavía no hay conversaciones compartidas.'}</p>}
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

