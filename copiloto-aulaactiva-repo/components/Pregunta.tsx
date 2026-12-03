'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Tabla } from '@/components/ui';

type Res = {
  pregunta: string;
  modo: string;
  sql: string;
  valido: boolean;
  categoria: string;
  motivo: string;
  columnas: string[];
  filas: unknown[][];
};
type Proveedor = 'nvidia';
type Credenciales = { proveedor: Proveedor; modelo: string; api_key: string };
type Mensaje = {
  id: string;
  autor: 'usuario' | 'asistente';
  texto: string;
  resultado?: Res;
  esError?: boolean;
};
type Turno = { role: 'user' | 'assistant'; content: string };
type ConsultaBody = { modo: 'ia' | 'predefinida'; id?: number; pregunta?: string };
type ResultadoVoz = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type ErrorVoz = { error: string };
type ReconocimientoVoz = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((evento: ResultadoVoz) => void) | null;
  onerror: ((evento: ErrorVoz) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type ConstructorVoz = new () => ReconocimientoVoz;
type VentanaVoz = Window & {
  SpeechRecognition?: ConstructorVoz;
  webkitSpeechRecognition?: ConstructorVoz;
};

const MODELO_NVIDIA = 'z-ai/glm-5.3-flash';
const PREGUNTAS_INICIALES = [1, 2, 4, 5];
const HISTORIAL_CHAT = 'conversacion_consultas_v2';

function esMensaje(valor: unknown): valor is Mensaje {
  if (!valor || typeof valor !== 'object') return false;
  const mensaje = valor as Partial<Mensaje>;
  return typeof mensaje.id === 'string'
    && (mensaje.autor === 'usuario' || mensaje.autor === 'asistente')
    && typeof mensaje.texto === 'string';
}

export default function Pregunta() {
  const [preguntas, setPreguntas] = useState<{ id: number; pregunta: string }[]>([]);
  const [modoServidor, setModoServidor] = useState({ cargando: true, disponible: false });
  const [credenciales, setCredenciales] = useState<Credenciales | null>(null);
  const [modelo, setModelo] = useState(MODELO_NVIDIA);
  const [claveBorrador, setClaveBorrador] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [configAbierta, setConfigAbierta] = useState(false);
  const [errorConfig, setErrorConfig] = useState('');
  const [borrador, setBorrador] = useState('');
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [historialCargado, setHistorialCargado] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');
  const [cargando, setCargando] = useState(false);
  const [vozDisponible, setVozDisponible] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [errorVoz, setErrorVoz] = useState('');
  const finChat = useRef<HTMLDivElement>(null);
  const reconocimiento = useRef<ReconocimientoVoz | null>(null);

  const iaCompartida = modoServidor.disponible;
  const iaActiva = Boolean(credenciales) || iaCompartida;

  useEffect(() => {
    fetch('/api/py/preguntas')
      .then(async (r) => {
        if (!r.ok) throw new Error('preguntas no disponibles');
        return r.json();
      })
      .then(setPreguntas)
      .catch(() => setErrorCarga('No se pudieron cargar las preguntas sugeridas.'));

    fetch('/api/py/modo')
      .then(async (r) => {
        if (!r.ok) throw new Error('modo no disponible');
        return r.json();
      })
      .then((m) => setModoServidor({ cargando: false, disponible: Boolean(m.ia_disponible) }))
      .catch(() => setModoServidor({ cargando: false, disponible: false }));

    try {
      const guardado = JSON.parse(localStorage.getItem(HISTORIAL_CHAT) || '[]');
      if (Array.isArray(guardado)) setMensajes(guardado.filter(esMensaje).slice(-40));
    } catch {
      // El chat inicia vacío si el historial local está dañado o deshabilitado.
    }
    setHistorialCargado(true);

    const ventana = window as VentanaVoz;
    setVozDisponible(Boolean(ventana.SpeechRecognition || ventana.webkitSpeechRecognition));
    return () => reconocimiento.current?.abort();
  }, []);

  useEffect(() => {
    if (!historialCargado) return;
    try {
      if (!mensajes.length) {
        localStorage.removeItem(HISTORIAL_CHAT);
        return;
      }
      const guardado = mensajes.slice(-40).map((mensaje) => ({
        ...mensaje,
        resultado: mensaje.resultado
          ? { ...mensaje.resultado, filas: mensaje.resultado.filas.slice(0, 30) }
          : undefined,
      }));
      localStorage.setItem(HISTORIAL_CHAT, JSON.stringify(guardado));
    } catch {
      // El chat sigue funcionando si el navegador no permite guardar el historial.
    }
  }, [mensajes, historialCargado]);

  useEffect(() => {
    finChat.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mensajes, cargando]);

  const abrirConfiguracion = () => {
    setModelo(credenciales?.modelo || MODELO_NVIDIA);
    setClaveBorrador('');
    setErrorConfig('');
    setConfigAbierta(true);
  };

  const guardarConfiguracion = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const clave = claveBorrador.trim();
    if (!clave) {
      setErrorConfig('Pega una clave API de NVIDIA para continuar.');
      return;
    }
    setCredenciales({ proveedor: 'nvidia', modelo: modelo.trim() || MODELO_NVIDIA, api_key: clave });
    setClaveBorrador('');
    setErrorConfig('');
    setConfigAbierta(false);
  };

  const quitarClave = () => {
    setCredenciales(null);
    setModelo(MODELO_NVIDIA);
    setClaveBorrador('');
  };

  const dictarPregunta = () => {
    const ventana = window as VentanaVoz;
    const Constructor = ventana.SpeechRecognition || ventana.webkitSpeechRecognition;
    if (!Constructor) {
      setErrorVoz('El dictado no está disponible en este navegador. Puedes escribir tu pregunta.');
      return;
    }
    if (escuchando) {
      reconocimiento.current?.stop();
      return;
    }

    setErrorVoz('');
    const motor = new Constructor();
    motor.lang = 'es-PE';
    motor.continuous = false;
    motor.interimResults = false;
    motor.maxAlternatives = 1;
    motor.onresult = (evento) => {
      const texto = Array.from(evento.results)
        .map((resultado) => resultado[0]?.transcript || '')
        .join(' ')
        .trim();
      if (texto) setBorrador((actual) => actual ? actual + ' ' + texto : texto);
    };
    motor.onerror = (evento) => {
      setErrorVoz(evento.error === 'not-allowed'
        ? 'Permite el acceso al micrófono en tu navegador para dictar.'
        : 'No se pudo transcribir el audio. Puedes escribir tu pregunta.');
    };
    motor.onend = () => {
      setEscuchando(false);
      reconocimiento.current = null;
    };
    reconocimiento.current = motor;
    try {
      motor.start();
      setEscuchando(true);
    } catch {
      reconocimiento.current = null;
      setEscuchando(false);
      setErrorVoz('No se pudo iniciar el micrófono. Inténtalo otra vez.');
    }
  };

  const contextoChat = (): Turno[] => mensajes
    .flatMap((mensaje): Turno[] => {
      if (mensaje.autor === 'usuario') {
        return [{ role: 'user', content: mensaje.texto.slice(0, 1200) }];
      }
      if (mensaje.resultado?.sql) {
        return [{ role: 'assistant', content: 'Consulta anterior validada: ' + mensaje.resultado.sql.slice(0, 1000) }];
      }
      return [];
    })
    .slice(-8);

  const consultar = async (cuerpo: ConsultaBody) => {
    const pregunta = cuerpo.modo === 'predefinida'
      ? preguntas.find((item) => item.id === cuerpo.id)?.pregunta || ''
      : (cuerpo.pregunta || '').trim();
    if (!pregunta || cargando) return;

    setCargando(true);
    setMensajes((actuales) => [
      ...actuales,
      { id: String(Date.now()) + '-u', autor: 'usuario', texto: pregunta },
    ]);

    try {
      const payload = {
        ...cuerpo,
        ...(cuerpo.modo === 'ia' ? { historial: contextoChat() } : {}),
        ...(cuerpo.modo === 'ia' && credenciales ? credenciales : {}),
      };
      const respuesta = await fetch('/api/py/consulta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        const detalle = typeof datos.detail === 'string' ? datos.detail : 'No se pudo completar la consulta.';
        throw new Error(detalle);
      }

      const resultado = datos as Res;
      setMensajes((actuales) => [
        ...actuales,
        {
          id: String(Date.now()) + '-a',
          autor: 'asistente',
          texto: resultado.valido
            ? 'Encontré este resultado en los datos de AulaActiva.'
            : 'No ejecuté la consulta porque el SQL fue bloqueado por el validador: ' + resultado.motivo,
          resultado,
        },
      ]);
    } catch (e) {
      setMensajes((actuales) => [
        ...actuales,
        {
          id: String(Date.now()) + '-e',
          autor: 'asistente',
          texto: String((e as Error).message || 'Ocurrió un error al consultar.'),
          esError: true,
        },
      ]);
    } finally {
      setCargando(false);
    }
  };

  const enviarPregunta = () => {
    if (!iaActiva) {
      abrirConfiguracion();
      return;
    }
    const pregunta = borrador.trim();
    if (!pregunta || cargando) return;
    setBorrador('');
    void consultar({ modo: 'ia', pregunta });
  };

  const enviarFormulario = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    enviarPregunta();
  };

  const manejarTecla = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if (evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      enviarPregunta();
    }
  };

  const nuevaConversacion = () => {
    if (!window.confirm('¿Borrar el historial guardado en este navegador e iniciar una conversación nueva?')) return;
    reconocimiento.current?.stop();
    setBorrador('');
    setErrorVoz('');
    setMensajes([]);
  };

  const preguntasPrincipales = preguntas.filter((q) => PREGUNTAS_INICIALES.includes(q.id));
  const otrasPreguntas = preguntas.filter((q) => !PREGUNTAS_INICIALES.includes(q.id));

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-violet-200/10 bg-gradient-to-br from-[#171024] via-[#100b19] to-[#0b0812] p-5 shadow-[0_24px_80px_-50px_rgba(167,139,250,0.55)] md:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-violet-200/15 bg-violet-400/10 text-xl text-violet-100">✦</span>
            <div>
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                {modoServidor.cargando ? 'Conectando con el asistente…' : iaCompartida ? 'NVIDIA IA compartida activa' : credenciales ? 'NVIDIA IA lista en esta sesión' : 'Asistente de datos'}
                {!modoServidor.cargando && (
                  <span className={'rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide ' + (iaCompartida ? 'border-emerald-300/20 bg-emerald-300/5 text-emerald-200' : iaActiva ? 'border-violet-300/20 bg-violet-300/5 text-violet-200' : 'border-amber-300/20 bg-amber-300/5 text-amber-200')}>
                    {iaCompartida ? 'para todos' : iaActiva ? 'sesión actual' : 'sin configurar'}
                  </span>
                )}
              </p>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
                {iaCompartida
                  ? 'Las preguntas libres usan la clave protegida del servidor. Cada visitante consulta sin pegar una clave.'
                  : credenciales
                    ? 'Tu clave solo vive en esta página; se borra al salir o recargar.'
                    : 'Las consultas sugeridas funcionan sin clave. Para preguntas libres, el administrador puede activar NVIDIA para todos en Vercel.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {!iaCompartida && !credenciales && (
              <button type="button" onClick={abrirConfiguracion} className="rounded-full border border-violet-300/25 bg-violet-400/10 px-4 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-400/20">
                Configurar NVIDIA
              </button>
            )}
            {credenciales && (
              <>
                <button type="button" onClick={abrirConfiguracion} className="rounded-full border border-violet-300/25 bg-violet-400/10 px-4 py-2 text-xs font-medium text-violet-100 hover:bg-violet-400/20">Cambiar mi clave</button>
                <button type="button" onClick={quitarClave} className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 hover:bg-white/10">Quitar clave</button>
              </>
            )}
            {mensajes.length > 0 && (
              <button type="button" disabled={cargando} onClick={nuevaConversacion} className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 transition hover:bg-white/10 disabled:cursor-wait disabled:opacity-50">
                Nueva conversación
              </button>
            )}
          </div>
        </div>
      </div>

      {errorCarga && <p role="status" className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">{errorCarga}</p>}

      <section aria-label="Chat de consultas" className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0b0812]/90 shadow-[0_28px_90px_-45px_rgba(167,139,250,0.4)]">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.025] px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-violet-300/20 bg-violet-400/10 text-lg text-violet-100">✦</span>
            <div>
              <p className="text-sm font-medium text-white">Copiloto AulaActiva</p>
              <p className="text-xs text-slate-500">Pregunta sobre los datos, tutorías y políticas vigentes</p>
            </div>
          </div>
          <span className="hidden rounded-full border border-emerald-300/15 bg-emerald-300/5 px-3 py-1 text-[10px] uppercase tracking-wide text-emerald-200 sm:inline-flex">SQL validado · solo lectura</span>
        </header>

        <div aria-live="polite" className="max-h-[38rem] min-h-[24rem] space-y-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
          {mensajes.length === 0 && (
            <div className="mx-auto max-w-2xl py-4 text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-400/15 to-fuchsia-400/10 text-2xl text-violet-100">✦</div>
              <p className="text-lg font-medium tracking-tight text-white">¿Qué quieres consultar?</p>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-400">Elige una pregunta para empezar o escribe y dicta tu consulta. La respuesta se obtiene de los datos del proyecto.</p>
              <div className="mt-6 grid gap-2 text-left sm:grid-cols-2">
                {preguntasPrincipales.map((q) => (
                  <button key={q.id} type="button" disabled={cargando} onClick={() => void consultar({ modo: 'predefinida', id: q.id })} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-3.5 text-left text-sm leading-relaxed text-slate-300 transition hover:-translate-y-0.5 hover:border-violet-300/25 hover:bg-violet-400/[0.07] hover:text-white disabled:opacity-50">
                    <span>{q.pregunta}</span>
                    <span aria-hidden="true" className="ml-2 text-violet-300 opacity-0 transition group-hover:opacity-100">↗</span>
                  </button>
                ))}
              </div>
              {otrasPreguntas.length > 0 && (
                <details className="mt-3 rounded-2xl border border-white/10 bg-white/[0.02] text-left">
                  <summary className="cursor-pointer px-4 py-3 text-xs font-medium text-slate-300 hover:text-white">Ver todas las preguntas sugeridas</summary>
                  <div className="grid gap-2 border-t border-white/10 p-3 sm:grid-cols-2">
                    {otrasPreguntas.map((q) => (
                      <button key={q.id} type="button" disabled={cargando} onClick={() => void consultar({ modo: 'predefinida', id: q.id })} className="rounded-xl border border-white/5 px-3 py-2 text-left text-xs leading-relaxed text-slate-400 transition hover:border-violet-300/20 hover:bg-violet-400/[0.06] hover:text-white disabled:opacity-50">
                        {q.pregunta}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}

          {mensajes.map((mensaje) => {
            const resultado = mensaje.resultado;
            const filas = resultado
              ? resultado.filas.map((fila) => Object.fromEntries(resultado.columnas.map((columna, indice) => [columna, fila[indice]])))
              : [];
            const esUsuario = mensaje.autor === 'usuario';
            const estilo = esUsuario
              ? 'rounded-br-md border border-violet-300/20 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 text-violet-50'
              : mensaje.esError
                ? 'rounded-bl-md border border-red-300/20 bg-red-500/10 text-red-100'
                : 'rounded-bl-md border border-white/10 bg-white/[0.045] text-slate-200';
            return (
              <div key={mensaje.id} className={'flex gap-3 ' + (esUsuario ? 'justify-end' : 'justify-start')}>
                {!esUsuario && <span aria-hidden="true" className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-400/10 text-sm text-violet-100">✦</span>}
                <div className={'min-w-0 max-w-[94%] rounded-2xl px-4 py-3 sm:max-w-[86%] ' + estilo}>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{mensaje.texto}</p>
                  {resultado && (
                    <div className="mt-3 space-y-3">
                      {resultado.valido ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="rounded-full border border-emerald-300/20 bg-emerald-300/5 px-2.5 py-1 text-emerald-200">Validación aprobada</span>
                            <span className="text-slate-400">{resultado.filas.length} {resultado.filas.length === 1 ? 'fila' : 'filas'}</span>
                          </div>
                          <Tabla filas={filas} />
                        </>
                      ) : <p className="text-xs text-red-200">Motivo: {resultado.motivo}</p>}
                      <details className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                        <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-200">Ver consulta técnica</summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-300">{resultado.sql}</pre>
                      </details>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {mensajes.length > 0 && preguntas.length > 0 && (
            <details className="rounded-2xl border border-white/10 bg-white/[0.02]">
              <summary className="cursor-pointer px-4 py-3 text-xs font-medium text-slate-400 hover:text-white">Explorar preguntas sugeridas</summary>
              <div className="grid gap-2 border-t border-white/10 p-3 sm:grid-cols-2">
                {preguntas.map((q) => (
                  <button key={q.id} type="button" disabled={cargando} onClick={() => void consultar({ modo: 'predefinida', id: q.id })} className="rounded-xl border border-white/5 px-3 py-2 text-left text-xs leading-relaxed text-slate-400 transition hover:border-violet-300/20 hover:bg-violet-400/[0.06] hover:text-white disabled:opacity-50">
                    {q.pregunta}
                  </button>
                ))}
              </div>
            </details>
          )}

          {cargando && (
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-400/10 text-sm text-violet-100">✦</span>
              <div className="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.045] px-4 py-3 text-sm text-slate-400">Consultando datos y validando la respuesta…</div>
            </div>
          )}
          <div ref={finChat} />
        </div>

        <form onSubmit={enviarFormulario} className="border-t border-white/10 bg-black/20 p-3 sm:p-4">
          <label htmlFor="pregunta-libre" className="sr-only">Escribe o dicta tu pregunta sobre AulaActiva</label>
          <textarea
            id="pregunta-libre"
            value={borrador}
            onChange={(evento) => setBorrador(evento.target.value)}
            onKeyDown={manejarTecla}
            rows={2}
            maxLength={2000}
            placeholder="Escribe tu pregunta sobre los datos de AulaActiva…"
            className="w-full resize-y rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm leading-relaxed text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-violet-300/40 focus:ring-2 focus:ring-violet-400/10"
          />
          <div className="mt-2 flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={dictarPregunta} disabled={!vozDisponible || cargando} aria-pressed={escuchando} aria-label={escuchando ? 'Detener dictado' : 'Dictar pregunta por voz'} title={vozDisponible ? 'Dictar pregunta' : 'El dictado no está disponible en este navegador'} className={'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ' + (escuchando ? 'border-red-300/30 bg-red-400/10 text-red-200' : 'border-white/10 text-slate-300 hover:border-violet-300/25 hover:bg-violet-400/10 hover:text-white')}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-4 0h8" strokeLinecap="round" />
                </svg>
                {escuchando ? 'Escuchando… detener' : 'Dictar pregunta'}
              </button>
              <span className="text-[10px] text-slate-500">Enter para enviar · Shift + Enter para nueva línea</span>
            </div>
            <button type="submit" disabled={cargando || !borrador.trim()} className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-5 py-2.5 text-xs font-medium text-white shadow-[0_0_24px_rgba(167,139,250,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
              {cargando ? 'Consultando…' : iaActiva ? 'Enviar pregunta' : 'Configurar NVIDIA'}
            </button>
          </div>
          <p className="mt-2 px-1 text-[10px] leading-relaxed text-slate-500">
            {errorVoz || (vozDisponible
              ? 'El micrófono requiere permiso. El navegador transcribe la voz; algunos navegadores envían el audio a su servicio. NVIDIA recibe solo el texto.'
              : 'El dictado depende del navegador y aquí no está disponible. Puedes escribir tu pregunta.')}
          </p>
        </form>
      </section>

      {configAbierta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(evento) => {
          if (evento.target === evento.currentTarget) {
            setClaveBorrador('');
            setConfigAbierta(false);
          }
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="configurar-nvidia-titulo" className="my-auto w-full max-w-lg rounded-3xl border border-white/10 bg-[#15101f] p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-emerald-200">NVIDIA NIM</p>
                <h3 id="configurar-nvidia-titulo" className="mt-2 text-xl font-medium text-white">Configurar NVIDIA API</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">Pega una clave para usar preguntas libres en esta sesión.</p>
              </div>
              <button type="button" aria-label="Cerrar formulario" onClick={() => { setClaveBorrador(''); setConfigAbierta(false); }} className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/10">Cerrar</button>
            </div>

            <form onSubmit={guardarConfiguracion} className="mt-6 space-y-4">
              <div>
                <label htmlFor="modelo-ia" className="mb-1.5 block text-xs font-medium text-slate-300">Modelo NVIDIA</label>
                <input id="modelo-ia" value={modelo} onChange={(evento) => setModelo(evento.target.value)} placeholder={MODELO_NVIDIA} maxLength={120} className="w-full rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2.5 text-sm outline-none placeholder:text-slate-500 focus:border-violet-300/40" />
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">Puedes dejar el modelo recomendado o escribir otro ID habilitado en tu cuenta NVIDIA.</p>
              </div>

              <div>
                <label htmlFor="clave-ia" className="mb-1.5 block text-xs font-medium text-slate-300">NVIDIA API Key</label>
                <div className="flex gap-2">
                  <input id="clave-ia" type={mostrarClave ? 'text' : 'password'} value={claveBorrador} onChange={(evento) => { setClaveBorrador(evento.target.value); setErrorConfig(''); }} placeholder="Pega aquí tu clave NVIDIA" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={512} required className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2.5 text-sm outline-none placeholder:text-slate-500 focus:border-violet-300/40" />
                  <button type="button" onClick={() => setMostrarClave((actual) => !actual)} className="rounded-xl border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/10">{mostrarClave ? 'Ocultar' : 'Mostrar'}</button>
                </div>
              </div>

              <p className="rounded-xl border border-emerald-300/10 bg-emerald-300/[0.04] p-3 text-xs leading-relaxed text-slate-300">
                Esta clave se guarda solo en la memoria de esta página y se envía al servidor al preguntar. Para que todos los visitantes usen una clave común, el administrador debe guardarla como secreto en las variables de Vercel; nunca se añade a GitHub.
              </p>
              {errorConfig && <p role="alert" className="text-sm text-red-300">{errorConfig}</p>}
              <div className="flex flex-col-reverse justify-end gap-2 pt-1 sm:flex-row">
                <button type="button" onClick={() => { setClaveBorrador(''); setConfigAbierta(false); }} className="rounded-full border border-white/10 px-5 py-2.5 text-sm text-slate-300 hover:bg-white/10">Cancelar</button>
                <button type="submit" className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_24px_rgba(167,139,250,0.25)] hover:brightness-110">Guardar en esta sesión</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
