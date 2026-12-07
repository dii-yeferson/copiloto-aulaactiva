'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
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
type Conversacion = { id: string; titulo: string; actualizada: string; mensajes: Mensaje[] };
type Turno = { role: 'user' | 'assistant'; content: string };
type ConsultaBody = { modo: 'ia' | 'predefinida'; id?: number; pregunta?: string };
type PreguntaSugerida = { id: string; pregunta: string; query_id: number | null };
type ResultadoVoz = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type ErrorVoz = { error: string };
type ReconocimientoVoz = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((evento: ResultadoVoz) => void) | null;
  onerror: ((evento: ErrorVoz) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type ConstructorVoz = new () => ReconocimientoVoz;
type VentanaVoz = Window & { SpeechRecognition?: ConstructorVoz; webkitSpeechRecognition?: ConstructorVoz };

const HISTORIAL_CHAT = 'aulaactiva_conversaciones_v1';
const HISTORIAL_ANTERIOR = 'conversacion_consultas_v2';
const MAX_CONVERSACIONES = 20;
const MAX_MENSAJES = 40;
const PREGUNTA_PROPOSITO: PreguntaSugerida = { id: 'proposito-aulaactiva', pregunta: '¿Para qué sirve esta aplicación?', query_id: null };

function nuevoIdConversacion() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caracter) => {
    const aleatorio = Math.floor(Math.random() * 16);
    return (caracter === 'x' ? aleatorio : (aleatorio & 0x3) | 0x8).toString(16);
  });
}

function esMensaje(valor: unknown): valor is Mensaje {
  if (!valor || typeof valor !== 'object') return false;
  const mensaje = valor as Partial<Mensaje>;
  return typeof mensaje.id === 'string'
    && (mensaje.autor === 'usuario' || mensaje.autor === 'asistente')
    && typeof mensaje.texto === 'string';
}

function tituloDe(mensajes: Mensaje[]) {
  const pregunta = mensajes.find((mensaje) => mensaje.autor === 'usuario')?.texto?.trim();
  if (!pregunta) return 'Nueva conversación';
  return pregunta.length > 54 ? pregunta.slice(0, 51).trimEnd() + '…' : pregunta;
}

function esConversacion(valor: unknown): valor is Conversacion {
  if (!valor || typeof valor !== 'object') return false;
  const conversacion = valor as Partial<Conversacion>;
  return typeof conversacion.id === 'string'
    && typeof conversacion.titulo === 'string'
    && typeof conversacion.actualizada === 'string'
    && Array.isArray(conversacion.mensajes)
    && conversacion.mensajes.every(esMensaje);
}

function fechaConversacion(valor: string) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(fecha);
}

export default function Pregunta() {
  const [preguntas, setPreguntas] = useState<PreguntaSugerida[]>([]);
  const [modoServidor, setModoServidor] = useState({ cargando: true, disponible: false });
  const [borrador, setBorrador] = useState('');
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([]);
  const [conversacionActivaId, setConversacionActivaId] = useState('');
  const [historialCargado, setHistorialCargado] = useState(false);
  const [verHistorial, setVerHistorial] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');
  const [cargando, setCargando] = useState(false);
  const [vozDisponible, setVozDisponible] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hablandoId, setHablandoId] = useState<string | null>(null);
  const [errorVoz, setErrorVoz] = useState('');
  const finChat = useRef<HTMLDivElement>(null);
  const reconocimiento = useRef<ReconocimientoVoz | null>(null);
  const conversationId = useRef('');

  const conversacionActiva = conversaciones.find((conversacion) => conversacion.id === conversacionActivaId);
  const mensajes = conversacionActiva?.mensajes ?? [];
  const conversacionesConMensajes = useMemo(
    () => conversaciones.filter((conversacion) => conversacion.mensajes.length > 0),
    [conversaciones],
  );
  const sugerenciasPrincipales = useMemo(() => {
    const seleccionadas = [1, 4]
      .map((id) => preguntas.find((pregunta) => pregunta.query_id === id))
      .filter((pregunta): pregunta is PreguntaSugerida => Boolean(pregunta));
    return [PREGUNTA_PROPOSITO, ...seleccionadas].slice(0, 3);
  }, [preguntas]);

  useEffect(() => {
    fetch('/api/py/preguntas')
      .then(async (respuesta) => {
        if (!respuesta.ok) throw new Error('preguntas no disponibles');
        return respuesta.json();
      })
      .then(setPreguntas)
      .catch(() => setErrorCarga('No se pudieron cargar los accesos rápidos.'));

    fetch('/api/py/modo')
      .then(async (respuesta) => {
        if (!respuesta.ok) throw new Error('modo no disponible');
        return respuesta.json();
      })
      .then((modo) => setModoServidor({ cargando: false, disponible: Boolean(modo.ia_disponible) }))
      .catch(() => setModoServidor({ cargando: false, disponible: false }));

    let lista: Conversacion[] = [];
    let idActiva = '';
    try {
      const guardado = JSON.parse(localStorage.getItem(HISTORIAL_CHAT) || 'null');
      if (guardado && typeof guardado === 'object' && Array.isArray(guardado.conversaciones)) {
        lista = guardado.conversaciones.filter(esConversacion).slice(0, MAX_CONVERSACIONES);
        idActiva = typeof guardado.activa === 'string' ? guardado.activa : '';
      }
    } catch { /* Si el historial nuevo está dañado, se intenta migrar el anterior. */ }

    if (!lista.length) {
      try {
        const anterior = JSON.parse(localStorage.getItem(HISTORIAL_ANTERIOR) || '[]');
        if (Array.isArray(anterior)) {
          const mensajesAnteriores = anterior.filter(esMensaje).slice(-MAX_MENSAJES);
          if (mensajesAnteriores.length) {
            const id = nuevoIdConversacion();
            lista = [{ id, titulo: tituloDe(mensajesAnteriores), actualizada: new Date().toISOString(), mensajes: mensajesAnteriores }];
            idActiva = id;
          }
        }
      } catch { /* Un historial antiguo inválido no impide abrir el chat. */ }
    }

    if (!lista.length) {
      const id = nuevoIdConversacion();
      lista = [{ id, titulo: 'Nueva conversación', actualizada: new Date().toISOString(), mensajes: [] }];
      idActiva = id;
    }
    if (!lista.some((conversacion) => conversacion.id === idActiva)) idActiva = lista[0].id;
    setConversaciones(lista);
    setConversacionActivaId(idActiva);
    conversationId.current = idActiva;

    const ventana = window as VentanaVoz;
    setVozDisponible(Boolean(ventana.SpeechRecognition || ventana.webkitSpeechRecognition));
    setHistorialCargado(true);
    return () => {
      reconocimiento.current?.abort();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (!historialCargado) return;
    try {
      const seguras = [...conversaciones].sort((a, b) => b.actualizada.localeCompare(a.actualizada)).slice(0, MAX_CONVERSACIONES).map((conversacion) => ({
        ...conversacion,
        mensajes: conversacion.mensajes.slice(-MAX_MENSAJES).map((mensaje) => ({
          ...mensaje,
          resultado: mensaje.resultado
            ? { ...mensaje.resultado, filas: mensaje.resultado.filas.slice(0, 20) }
            : undefined,
        })),
      }));
      localStorage.setItem(HISTORIAL_CHAT, JSON.stringify({ version: 1, activa: conversacionActivaId, conversaciones: seguras }));
    } catch { /* El chat sigue funcionando si el navegador no permite guardar el historial. */ }
  }, [conversaciones, conversacionActivaId, historialCargado]);

  useEffect(() => {
    finChat.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mensajes, cargando]);

  const agregarMensaje = (mensaje: Mensaje) => {
    const id = conversationId.current || conversacionActivaId;
    const fecha = new Date().toISOString();
    setConversaciones((actuales) => {
      const lista = actuales.some((conversacion) => conversacion.id === id)
        ? actuales
        : [{ id, titulo: 'Nueva conversación', actualizada: fecha, mensajes: [] }, ...actuales];
      return lista.map((conversacion) => {
        if (conversacion.id !== id) return conversacion;
        const mensajesActualizados = [...conversacion.mensajes, mensaje].slice(-MAX_MENSAJES);
        return {
          ...conversacion,
          titulo: conversacion.titulo === 'Nueva conversación' ? tituloDe(mensajesActualizados) : conversacion.titulo,
          actualizada: fecha,
          mensajes: mensajesActualizados,
        };
      }).sort((a, b) => b.actualizada.localeCompare(a.actualizada)).slice(0, MAX_CONVERSACIONES);
    });
  };

  const dictarPregunta = () => {
    const ventana = window as VentanaVoz;
    const Constructor = ventana.SpeechRecognition || ventana.webkitSpeechRecognition;
    if (!Constructor) {
      setErrorVoz('El dictado no está disponible en este navegador. Escribe tu pregunta.');
      return;
    }
    if (escuchando) { reconocimiento.current?.stop(); return; }
    setErrorVoz('');
    const motor = new Constructor();
    motor.lang = 'es-PE';
    motor.continuous = false;
    motor.interimResults = false;
    motor.maxAlternatives = 1;
    motor.onresult = (evento) => {
      const texto = Array.from(evento.results).map((resultado) => resultado[0]?.transcript || '').join(' ').trim();
      if (texto) setBorrador((actual) => actual ? actual + ' ' + texto : texto);
    };
    motor.onerror = (evento) => setErrorVoz(evento.error === 'not-allowed'
      ? 'Permite el acceso al micrófono para dictar.'
      : 'No se pudo transcribir el audio. Escribe tu pregunta.');
    motor.onend = () => { setEscuchando(false); reconocimiento.current = null; };
    reconocimiento.current = motor;
    try { motor.start(); setEscuchando(true); }
    catch { reconocimiento.current = null; setEscuchando(false); setErrorVoz('No se pudo iniciar el micrófono. Inténtalo otra vez.'); }
  };

  const leerRespuesta = (id: string, texto: string) => {
    if (!('speechSynthesis' in window)) {
      setErrorVoz('La lectura en voz alta no está disponible en este navegador.');
      return;
    }
    if (hablandoId === id) { window.speechSynthesis.cancel(); setHablandoId(null); return; }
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
      if (mensaje.autor === 'usuario') return [{ role: 'user', content: mensaje.texto.slice(0, 1200) }];
      if (mensaje.autor === 'asistente' && !mensaje.esError) {
        const contexto = mensaje.resultado?.sql
          ? 'Consulta anterior validada: ' + mensaje.resultado.sql.slice(0, 1000)
          : mensaje.texto;
        return [{ role: 'assistant', content: contexto.slice(0, 1200) }];
      }
      return [];
    })
    .slice(-8);

  const consultar = async (cuerpo: ConsultaBody) => {
    const pregunta = cuerpo.modo === 'predefinida'
      ? preguntas.find((item) => item.query_id === cuerpo.id)?.pregunta || ''
      : (cuerpo.pregunta || '').trim();
    if (!pregunta || cargando) return;

    const historial = contextoChat();
    setCargando(true);
    agregarMensaje({ id: nuevoIdConversacion(), autor: 'usuario', texto: pregunta });
    try {
      const respuesta = await fetch('/api/py/consulta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cuerpo, ...(cuerpo.modo === 'ia' ? { historial } : {}) }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        const detalle = typeof datos.detail === 'string' ? datos.detail : 'No se pudo completar la consulta.';
        throw new Error(detalle);
      }
      const resultado = datos as Res;
      const textoRespuesta = resultado.respuesta || (resultado.valido
        ? 'Encontré este resultado en los datos disponibles.'
        : 'No ejecuté la consulta porque el SQL no pasó la validación de solo lectura.');
      agregarMensaje({ id: nuevoIdConversacion(), autor: 'asistente', texto: textoRespuesta, resultado });
    } catch (error) {
      const texto = String((error as Error).message || 'Ocurrió un error al consultar.');
      agregarMensaje({ id: nuevoIdConversacion(), autor: 'asistente', texto, esError: true });
    } finally { setCargando(false); }
  };

  const elegirSugerencia = (sugerencia: PreguntaSugerida) => {
    if (sugerencia.query_id) void consultar({ modo: 'predefinida', id: sugerencia.query_id });
    else void consultar({ modo: 'ia', pregunta: sugerencia.pregunta });
  };

  const enviarPregunta = () => {
    const pregunta = borrador.trim();
    if (!pregunta || cargando) return;
    setBorrador('');
    void consultar({ modo: 'ia', pregunta });
  };

  const enviarFormulario = (evento: FormEvent<HTMLFormElement>) => { evento.preventDefault(); enviarPregunta(); };
  const manejarTecla = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if (evento.key === 'Enter' && !evento.shiftKey) { evento.preventDefault(); enviarPregunta(); }
  };

  const nuevaConversacion = () => {
    if (cargando) return;
    reconocimiento.current?.stop();
    window.speechSynthesis?.cancel();
    const id = nuevoIdConversacion();
    const nueva: Conversacion = { id, titulo: 'Nueva conversación', actualizada: new Date().toISOString(), mensajes: [] };
    setConversaciones((actuales) => [nueva, ...actuales.filter((conversacion) => conversacion.mensajes.length > 0)].slice(0, MAX_CONVERSACIONES));
    setConversacionActivaId(id);
    conversationId.current = id;
    setBorrador('');
    setErrorVoz('');
  };

  const abrirConversacion = (conversacion: Conversacion) => {
    if (cargando) return;
    setConversacionActivaId(conversacion.id);
    conversationId.current = conversacion.id;
    setErrorVoz('');
    setVerHistorial(false);
  };

  return (
    <section aria-label="Chat de AulaActiva" className="vidrio overflow-hidden rounded-[1.6rem] shadow-[0_24px_80px_-50px_rgba(139,92,246,.42)]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-white/[0.012] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-violet-200/15 bg-violet-300/[0.08] text-sm text-violet-100">✦</span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Asistente AulaActiva</p>
            <p className="mt-0.5 truncate text-[10px] text-slate-500">{modoServidor.cargando ? 'Conectando…' : modoServidor.disponible ? 'IA disponible · datos de solo lectura' : 'Respuestas rápidas disponibles'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setVerHistorial((visible) => !visible)} aria-expanded={verHistorial} className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-2 text-[11px] font-medium text-slate-300 transition hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
            Historial <span className="ml-1 text-slate-500">{conversacionesConMensajes.length}</span>
          </button>
          <button type="button" disabled={cargando} onClick={nuevaConversacion} className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2 text-[11px] font-semibold text-white transition hover:brightness-110 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200">Nueva</button>
        </div>
      </header>

      {errorCarga && <p role="status" className="mx-4 mt-3 rounded-xl border border-amber-200/15 bg-amber-200/[0.045] p-3 text-xs text-amber-100">{errorCarga}</p>}

      <div className={verHistorial ? 'grid lg:grid-cols-[240px_minmax(0,1fr)]' : ''}>
        {verHistorial && (
          <aside aria-label="Conversaciones anteriores" className="border-b border-white/[0.08] bg-black/[0.08] p-3 lg:border-b-0 lg:border-r">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Conversaciones</h2>
              <button type="button" onClick={() => setVerHistorial(false)} className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300" aria-label="Cerrar historial">×</button>
            </div>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1 lg:max-h-[34rem]">
              {conversacionesConMensajes.map((conversacion) => {
                const activa = conversacion.id === conversacionActivaId;
                return (
                  <button key={conversacion.id} type="button" disabled={cargando} onClick={() => abrirConversacion(conversacion)} className={'block w-full rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:opacity-40 ' + (activa ? 'border-violet-200/20 bg-violet-300/[0.09]' : 'border-transparent hover:border-white/[0.08] hover:bg-white/[0.04]')}>
                    <span className={'block truncate text-xs font-medium ' + (activa ? 'text-white' : 'text-slate-300')}>{conversacion.titulo}</span>
                    <span className="mt-1 block text-[10px] text-slate-500">{fechaConversacion(conversacion.actualizada)} · {conversacion.mensajes.filter((mensaje) => mensaje.autor === 'usuario').length} preguntas</span>
                  </button>
                );
              })}
              {!conversacionesConMensajes.length && <p className="rounded-xl border border-dashed border-white/10 px-3 py-4 text-xs text-slate-500">Aún no hay conversaciones guardadas.</p>}
              <p className="px-2 pt-1 text-[10px] leading-relaxed text-slate-600">Este historial se guarda solo en este navegador.</p>
            </div>
          </aside>
        )}

        <div className="min-w-0">
          <div aria-live="polite" aria-relevant="additions text" className="max-h-[38rem] min-h-[20rem] space-y-5 overflow-y-auto px-4 py-5 sm:px-5 sm:py-6">
            {mensajes.length === 0 && (
              <div className="mx-auto max-w-xl py-7 text-center sm:py-10">
                <span aria-hidden="true" className="orbe mx-auto grid h-11 w-11 place-items-center rounded-full text-base text-white">✦</span>
                <p className="mt-4 text-lg font-semibold tracking-tight text-white">Hola, ¿qué quieres entender?</p>
                <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-slate-500 sm:text-xs">Consulta el riesgo de renovación, las tutorías, el plan o el funcionamiento de AulaActiva.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {sugerenciasPrincipales.map((pregunta) => (
                    <button key={pregunta.id} type="button" disabled={cargando} onClick={() => elegirSugerencia(pregunta)} className="max-w-full rounded-full border border-white/[0.09] bg-white/[0.035] px-3.5 py-2 text-left text-[11px] leading-relaxed text-slate-300 transition hover:border-violet-200/20 hover:bg-violet-300/[0.08] hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">{pregunta.pregunta}</button>
                  ))}
                </div>
              </div>
            )}

            {mensajes.map((mensaje) => {
              const resultado = mensaje.resultado;
              const filas = resultado
                ? resultado.filas.map((fila) => Object.fromEntries(resultado.columnas.map((columna, indice) => [columna, fila[indice]])))
                : [];
              const esUsuario = mensaje.autor === 'usuario';
              const estilo = esUsuario
                ? 'rounded-br-md border border-violet-200/15 bg-violet-400/[0.13] text-violet-50'
                : mensaje.esError
                  ? 'rounded-bl-md border border-red-200/15 bg-red-400/[0.08] text-red-100'
                  : 'rounded-bl-md border border-white/[0.08] bg-white/[0.045] text-slate-200';
              return (
                <div key={mensaje.id} className={'flex gap-2.5 ' + (esUsuario ? 'justify-end' : 'justify-start')}>
                  {!esUsuario && <span aria-hidden="true" className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-violet-200/10 bg-violet-300/[0.07] text-[11px] text-violet-100">✦</span>}
                  <div className={'min-w-0 max-w-[94%] rounded-2xl px-3.5 py-3 sm:max-w-[86%] ' + estilo}>
                  <p className="whitespace-pre-wrap text-[12px] leading-[1.75] sm:text-[13px]">{mensaje.texto}</p>
                    {resultado && resultado.columnas.length > 0 && (
                      <div className="mt-3 space-y-2.5">
                        {resultado.valido ? <Tabla filas={filas} max={20} /> : <p className="text-xs text-red-200">{resultado.motivo}</p>}
                        {resultado.sql && <details className="rounded-lg border border-white/[0.08] bg-black/15 px-3 py-2">
                          <summary className="cursor-pointer text-[10px] text-slate-400 hover:text-slate-200">Detalle técnico</summary>
                          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-[10px] leading-relaxed text-slate-300">{resultado.sql}</pre>
                        </details>}
                      </div>
                    )}
                    {!esUsuario && !mensaje.esError && <button type="button" onClick={() => leerRespuesta(mensaje.id, mensaje.texto)} className="mt-2 rounded-md text-[10px] text-slate-500 transition hover:text-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300" aria-label={hablandoId === mensaje.id ? 'Detener lectura de la respuesta' : 'Escuchar respuesta'}>{hablandoId === mensaje.id ? '■ Detener audio' : '◖ Escuchar'}</button>}
                  </div>
                </div>
              );
            })}

            {cargando && <div className="flex items-center gap-2.5"><span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-lg bg-violet-300/[0.08] text-xs text-violet-100">✦</span><p className="rounded-2xl rounded-bl-md border border-white/[0.08] bg-white/[0.04] px-3.5 py-3 text-xs text-slate-400">Revisando el corte de AulaActiva…</p></div>}
            <div ref={finChat} />
          </div>

          <form onSubmit={enviarFormulario} className="border-t border-white/[0.08] bg-black/[0.13] p-3 sm:p-4">
            <label htmlFor="pregunta-libre" className="sr-only">Escribe o dicta tu pregunta sobre AulaActiva</label>
            <textarea id="pregunta-libre" value={borrador} onChange={(evento) => setBorrador(evento.target.value)} onKeyDown={manejarTecla} rows={2} maxLength={2000} placeholder="Escribe tu pregunta…" className="w-full resize-y rounded-2xl border border-white/[0.09] bg-[#100d1a]/75 px-4 py-3 text-[13px] leading-relaxed text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-violet-200/25 focus:ring-2 focus:ring-violet-300/10" />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={dictarPregunta} disabled={!vozDisponible || cargando} aria-pressed={escuchando} aria-label={escuchando ? 'Detener dictado' : 'Dictar pregunta'} title={vozDisponible ? 'Dictar pregunta' : 'El dictado no está disponible en este navegador'} className={'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] transition disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ' + (escuchando ? 'border-red-200/20 bg-red-400/[0.08] text-red-100' : 'border-white/10 text-slate-300 hover:border-violet-200/20 hover:bg-violet-300/[0.07] hover:text-white')}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-4 0h8" strokeLinecap="round" /></svg>
                  {escuchando ? 'Escuchando' : 'Dictar'}
                </button>
              </div>
              <button type="submit" disabled={cargando || !borrador.trim()} className="min-h-9 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-[11px] font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200">{cargando ? 'Consultando…' : 'Enviar'}</button>
            </div>
            {errorVoz && <p role="status" className="mt-2 px-1 text-[11px] text-amber-200">{errorVoz}</p>}
            {!errorVoz && escuchando && <p role="status" className="mt-2 px-1 text-[11px] text-violet-200">Te escucho…</p>}
          </form>
        </div>
      </div>
    </section>
  );
}
