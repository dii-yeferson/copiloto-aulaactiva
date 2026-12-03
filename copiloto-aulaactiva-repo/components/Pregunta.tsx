'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Tabla } from '@/components/ui';

type Res = {
  pregunta: string;
  modo: string;
  respuesta?: string;
  sql: string;
  valido: boolean;
  categoria: string;
  motivo: string;
  columnas: string[];
  filas: unknown[][];
};
type Mensaje = {
  id: string;
  autor: 'usuario' | 'asistente';
  texto: string;
  resultado?: Res;
  esError?: boolean;
};
type Turno = { role: 'user' | 'assistant'; content: string };
type ConsultaBody = { modo: 'ia' | 'predefinida'; id?: number; pregunta?: string };
type PreguntaSugerida = { id: string; pregunta: string; query_id: number | null };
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

const PREGUNTAS_INICIALES = [1, 2, 4, 5];
const HISTORIAL_CHAT = 'conversacion_consultas_v2';
const CONSENTIMIENTO_REGISTRO = 'aulaactiva_guardar_consultas_v1';

function esMensaje(valor: unknown): valor is Mensaje {
  if (!valor || typeof valor !== 'object') return false;
  const mensaje = valor as Partial<Mensaje>;
  return typeof mensaje.id === 'string'
    && (mensaje.autor === 'usuario' || mensaje.autor === 'asistente')
    && typeof mensaje.texto === 'string';
}

function nuevoIdConversacion() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caracter) => {
    const aleatorio = Math.floor(Math.random() * 16);
    return (caracter === 'x' ? aleatorio : (aleatorio & 0x3) | 0x8).toString(16);
  });
}

export default function Pregunta() {
  const [preguntas, setPreguntas] = useState<PreguntaSugerida[]>([]);
  const [modoServidor, setModoServidor] = useState({ cargando: true, disponible: false });
  const [borrador, setBorrador] = useState('');
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [historialCargado, setHistorialCargado] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');
  const [cargando, setCargando] = useState(false);
  const [vozDisponible, setVozDisponible] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hablandoId, setHablandoId] = useState<string | null>(null);
  const [errorVoz, setErrorVoz] = useState('');
  const [guardarConsultas, setGuardarConsultas] = useState(false);
  const [avisoRegistro, setAvisoRegistro] = useState('');
  const finChat = useRef<HTMLDivElement>(null);
  const reconocimiento = useRef<ReconocimientoVoz | null>(null);
  const conversacionId = useRef('');

  const iaCompartida = modoServidor.disponible;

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
    try {
      setGuardarConsultas(localStorage.getItem(CONSENTIMIENTO_REGISTRO) === 'true');
    } catch {
      // El consentimiento puede elegirse durante esta visita aunque storage esté bloqueado.
    }
    conversacionId.current = nuevoIdConversacion();
    setHistorialCargado(true);

    const ventana = window as VentanaVoz;
    setVozDisponible(Boolean(ventana.SpeechRecognition || ventana.webkitSpeechRecognition));
    return () => {
      reconocimiento.current?.abort();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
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

  const leerRespuesta = (id: string, texto: string) => {
    if (!('speechSynthesis' in window)) {
      setErrorVoz('La lectura en voz alta no está disponible en este navegador.');
      return;
    }
    if (hablandoId === id) {
      window.speechSynthesis.cancel();
      setHablandoId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const voz = new SpeechSynthesisUtterance(texto);
    voz.lang = 'es-PE';
    voz.onend = () => setHablandoId(null);
    voz.onerror = () => setHablandoId(null);
    setHablandoId(id);
    window.speechSynthesis.speak(voz);
  };

  const contextoChat = (): Turno[] => mensajes
    .flatMap((mensaje): Turno[] => {
      if (mensaje.autor === 'usuario') {
        return [{ role: 'user', content: mensaje.texto.slice(0, 1200) }];
      }
      if (mensaje.autor === 'asistente' && !mensaje.esError) {
        const contexto = mensaje.resultado?.sql
          ? 'Consulta anterior validada: ' + mensaje.resultado.sql.slice(0, 1000)
          : mensaje.texto;
        return [{ role: 'assistant', content: contexto.slice(0, 1200) }];
      }
      return [];
    })
    .slice(-8);

  const registrarConsulta = (pregunta: string, respuesta: string, modo: string) => {
    if (!guardarConsultas) return;
    const conversationId = conversacionId.current || nuevoIdConversacion();
    conversacionId.current = conversationId;
    void fetch('/api/chat/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consent: true,
        conversation_id: conversationId,
        question: pregunta,
        answer: respuesta,
        mode: ['ia', 'predefinida', 'conversacion'].includes(modo) ? modo : 'ia',
      }),
    }).then((r) => {
      setAvisoRegistro(r.ok ? 'Consulta compartida con el administrador.' : 'No se pudo guardar esta consulta. El chat sigue funcionando.');
    }).catch(() => setAvisoRegistro('No se pudo guardar esta consulta. El chat sigue funcionando.'));
  };

  const elegirSugerencia = (sugerencia: PreguntaSugerida) => {
    if (sugerencia.query_id) {
      void consultar({ modo: 'predefinida', id: sugerencia.query_id });
    } else {
      void consultar({ modo: 'ia', pregunta: sugerencia.pregunta });
    }
  };

  const consultar = async (cuerpo: ConsultaBody) => {
    const pregunta = cuerpo.modo === 'predefinida'
      ? preguntas.find((item) => item.query_id === cuerpo.id)?.pregunta || ''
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
      const textoRespuesta = resultado.respuesta || (resultado.valido
        ? 'Encontré este resultado en los datos de AulaActiva.'
        : 'No ejecuté la consulta porque el SQL fue bloqueado por el validador: ' + resultado.motivo);
      registrarConsulta(pregunta, textoRespuesta, resultado.modo || cuerpo.modo);
      setMensajes((actuales) => [
        ...actuales,
        {
          id: String(Date.now()) + '-a',
          autor: 'asistente',
          texto: textoRespuesta,
          resultado,
        },
      ]);
    } catch (e) {
      registrarConsulta(pregunta, 'No se pudo completar la consulta.', cuerpo.modo);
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
    conversacionId.current = nuevoIdConversacion();
    setMensajes([]);
  };

  const preguntasPrincipales = preguntas.filter((q) => q.query_id !== null && PREGUNTAS_INICIALES.includes(q.query_id));
  const otrasPreguntas = preguntas.filter((q) => q.query_id === null || !PREGUNTAS_INICIALES.includes(q.query_id));

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#111018] px-4 py-3.5 md:px-5">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-violet-200/15 bg-violet-400/10 text-lg text-violet-100">✦</span>
            <div>
              <p className="text-sm font-medium text-white">Copiloto AulaActiva</p>
              <p className="mt-0.5 text-xs text-slate-400">{modoServidor.cargando ? 'Preparando el chat…' : iaCompartida ? 'Asistente disponible' : 'Consultas sugeridas disponibles'}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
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
            <div className="mx-auto max-w-2xl py-5 text-center">
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-violet-300/20 bg-violet-400/10 text-xl text-violet-100">✦</div>
              <p className="text-lg font-medium tracking-tight text-white">Hola, soy tu asistente de AulaActiva.</p>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-400">¿Qué te gustaría revisar?</p>
              <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
                {preguntasPrincipales.map((q) => (
                  <button key={q.id} type="button" disabled={cargando} onClick={() => elegirSugerencia(q)} className="group rounded-2xl border border-white/10 bg-white/[0.025] p-3.5 text-left text-sm leading-relaxed text-slate-300 transition hover:-translate-y-0.5 hover:border-violet-300/25 hover:bg-violet-400/[0.07] hover:text-white disabled:opacity-50">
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
                      <button key={q.id} type="button" disabled={cargando} onClick={() => elegirSugerencia(q)} className="rounded-xl border border-white/5 px-3 py-2 text-left text-xs leading-relaxed text-slate-400 transition hover:border-violet-300/20 hover:bg-violet-400/[0.06] hover:text-white disabled:opacity-50">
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
                  {resultado && resultado.columnas.length > 0 && (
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
                  {!esUsuario && !mensaje.esError && (
                    <button type="button" onClick={() => leerRespuesta(mensaje.id, mensaje.texto)} className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-500 transition hover:text-violet-200" aria-label={hablandoId === mensaje.id ? 'Detener lectura' : 'Escuchar respuesta'}>
                      {hablandoId === mensaje.id ? '■ Detener' : '◖ Escuchar'}
                    </button>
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
                  <button key={q.id} type="button" disabled={cargando} onClick={() => elegirSugerencia(q)} className="rounded-xl border border-white/5 px-3 py-2 text-left text-xs leading-relaxed text-slate-400 transition hover:border-violet-300/20 hover:bg-violet-400/[0.06] hover:text-white disabled:opacity-50">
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
            placeholder="Escribe un mensaje…"
            className="w-full resize-y rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm leading-relaxed text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-violet-300/40 focus:ring-2 focus:ring-violet-400/10"
          />
          <div className="mt-2 flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={dictarPregunta} disabled={!vozDisponible || cargando} aria-pressed={escuchando} aria-label={escuchando ? 'Detener dictado' : 'Hablar'} title={vozDisponible ? 'Hablar' : 'El dictado no está disponible en este navegador'} className={'inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs transition disabled:cursor-not-allowed disabled:opacity-40 ' + (escuchando ? 'border-red-300/30 bg-red-400/10 text-red-200' : 'border-white/10 text-slate-300 hover:border-violet-300/25 hover:bg-violet-400/10 hover:text-white')}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-4 0h8" strokeLinecap="round" />
                </svg>
                {escuchando ? 'Escuchando… detener' : 'Hablar'}
              </button>
              <span className="text-[10px] text-slate-500">Enter para enviar · Shift + Enter para nueva línea</span>
            </div>
            <button type="submit" disabled={cargando || !borrador.trim()} className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-5 py-2.5 text-xs font-medium text-white shadow-[0_0_24px_rgba(167,139,250,0.22)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">
              {cargando ? 'Pensando…' : 'Enviar'}
            </button>
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-2 px-1 text-[11px] text-slate-400">
            <input
              type="checkbox"
              checked={guardarConsultas}
              onChange={(evento) => {
                const aceptar = evento.target.checked;
                setGuardarConsultas(aceptar);
                setAvisoRegistro('');
                try {
                  if (aceptar) localStorage.setItem(CONSENTIMIENTO_REGISTRO, 'true');
                  else localStorage.removeItem(CONSENTIMIENTO_REGISTRO);
                } catch { /* El chat sigue disponible sin almacenamiento local. */ }
              }}
              className="mt-0.5 accent-violet-400"
            />
            <span>Opcional: compartir mis preguntas con el administrador para mejorar AulaActiva. Se eliminan en 30 días; no se guarda mi nombre ni IP.</span>
          </label>
          {avisoRegistro && <p role="status" className="mt-2 px-1 text-[11px] text-slate-500">{avisoRegistro}</p>}
          {errorVoz && <p role="status" className="mt-2 px-1 text-[11px] text-amber-200">{errorVoz}</p>}
          {!errorVoz && escuchando && <p role="status" className="mt-2 px-1 text-[11px] text-violet-200">Te escucho…</p>}
        </form>
      </section>

    </div>
  );
}
