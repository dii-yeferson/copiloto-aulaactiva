'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Tabla } from '@/components/ui';
import { Icono, LogoAgente } from '@/components/Iconos';

type Res = {
  pregunta: string; modo: string; respuesta?: string; sql: string; valido: boolean;
  categoria: string; motivo: string; columnas: string[]; filas: unknown[][];
};
type Mensaje = { id: string; autor: 'usuario' | 'asistente'; texto: string; resultado?: Res; esError?: boolean };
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
export type EstadoServidor = { cargando: boolean; disponible: boolean; error: boolean; proveedor: string; modelo: string };

const HISTORIAL_CHAT = 'aulaactiva_conversaciones_v1';
const HISTORIAL_ANTERIOR = 'conversacion_consultas_v2';
const MAX_CONVERSACIONES = 20;
const MAX_MENSAJES = 40;
const CADUCIDAD_MS = 24 * 60 * 60 * 1000;
const PREGUNTA_PROPOSITO: PreguntaSugerida = { id: 'proposito-aulaactiva', pregunta: '¿Para qué sirve esta aplicación?', query_id: null };

function nuevoId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const a = Math.floor(Math.random() * 16);
    return (c === 'x' ? a : (a & 0x3) | 0x8).toString(16);
  });
}
function esMensaje(v: unknown): v is Mensaje {
  if (!v || typeof v !== 'object') return false;
  const m = v as Partial<Mensaje>;
  return typeof m.id === 'string' && (m.autor === 'usuario' || m.autor === 'asistente') && typeof m.texto === 'string';
}
function esConversacion(v: unknown): v is Conversacion {
  if (!v || typeof v !== 'object') return false;
  const c = v as Partial<Conversacion>;
  return typeof c.id === 'string' && typeof c.titulo === 'string' && typeof c.actualizada === 'string' && Array.isArray(c.mensajes) && c.mensajes.every(esMensaje);
}
function tituloDe(mensajes: Mensaje[]) {
  const p = mensajes.find((m) => m.autor === 'usuario')?.texto?.trim();
  if (!p) return 'Nueva conversación';
  return p.length > 54 ? p.slice(0, 51).trimEnd() + '…' : p;
}
function fechaCorta(valor: string) {
  const f = new Date(valor);
  if (Number.isNaN(f.getTime())) return '';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(f);
}
const vigente = (c: Conversacion) => Date.now() - new Date(c.actualizada).getTime() < CADUCIDAD_MS;
function descargarJson(nombre: string, datos: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  URL.revokeObjectURL(url);
}

// Píldora de herramienta: la consulta SQL de solo lectura que ejecutó el asistente
function PildoraHerramienta({ resultado, corriendo }: { resultado?: Res; corriendo?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const color = corriendo ? '' : resultado?.valido ? 'bg-bajo' : 'bg-alto';
  return (
    <div className="mt-2">
      <button type="button" disabled={corriendo} onClick={() => setAbierta((v) => !v)} aria-expanded={abierta}
        className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 text-[11px] text-white/70 transition hover:bg-white/10">
        {corriendo
          ? <span aria-hidden="true" className="h-3 w-3 animate-spin rounded-full border-2 border-white/25 border-t-white" />
          : <span aria-hidden="true" className={'h-2 w-2 rounded-full ' + color} />}
        <span className="font-mono">consultar_datos</span>
        {!corriendo && resultado && <span className="text-white/35">{resultado.valido ? `${resultado.filas.length} filas` : 'bloqueada'}</span>}
      </button>
      {abierta && resultado && (
        <div className="mt-2 space-y-2">
          <p className="titulo-panel !text-[10px]">Argumentos</p>
          <pre className="max-h-60 overflow-auto rounded-2xl bg-black/40 p-3 text-[10.5px] leading-relaxed text-white/75">{JSON.stringify({ modo: resultado.modo, categoria: resultado.categoria, sql: resultado.sql }, null, 2)}</pre>
          <p className="titulo-panel !text-[10px]">Resultado</p>
          <pre className="max-h-60 overflow-auto rounded-2xl bg-black/40 p-3 text-[10.5px] leading-relaxed text-white/75">{JSON.stringify({ valido: resultado.valido, motivo: resultado.motivo, columnas: resultado.columnas, filas: resultado.filas.slice(0, 20) }, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

export default function AgentChat({ variante, servidor, pendiente, onConsumida, onEstado, onCerrar }: {
  variante: 'panel' | 'flotante' | 'completo';
  servidor: EstadoServidor;
  pendiente: { id: number; texto: string } | null;
  onConsumida: () => void;
  onEstado: (e: { conversaciones: number; trabajando: boolean }) => void;
  onCerrar?: () => void;
}) {
  const [preguntas, setPreguntas] = useState<PreguntaSugerida[]>([]);
  const [borrador, setBorrador] = useState('');
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([]);
  const [activaId, setActivaId] = useState('');
  const [cargado, setCargado] = useState(false);
  const [verHistorial, setVerHistorial] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');
  const [cargando, setCargando] = useState(false);
  const [vozDisponible, setVozDisponible] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hablandoId, setHablandoId] = useState<string | null>(null);
  const [errorVoz, setErrorVoz] = useState('');
  const finChat = useRef<HTMLDivElement>(null);
  const reconocimiento = useRef<ReconocimientoVoz | null>(null);
  const idActual = useRef('');

  const activa = conversaciones.find((c) => c.id === activaId);
  const mensajes = activa?.mensajes ?? [];
  const conMensajes = useMemo(() => conversaciones.filter((c) => c.mensajes.length > 0), [conversaciones]);
  const sugerencias = useMemo(() => {
    const elegidas = [1, 2, 4, 7].map((id) => preguntas.find((p) => p.query_id === id)).filter((p): p is PreguntaSugerida => Boolean(p));
    return [PREGUNTA_PROPOSITO, ...elegidas].slice(0, 4);
  }, [preguntas]);

  useEffect(() => { onEstado({ conversaciones: conMensajes.length, trabajando: cargando }); }, [conMensajes.length, cargando, onEstado]);

  useEffect(() => {
    fetch('/api/py/preguntas')
      .then(async (r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setPreguntas)
      .catch(() => setErrorCarga('No se pudieron cargar los accesos rápidos.'));

    let lista: Conversacion[] = [];
    let idActiva = '';
    try {
      const guardado = JSON.parse(localStorage.getItem(HISTORIAL_CHAT) || 'null');
      if (guardado && typeof guardado === 'object' && Array.isArray(guardado.conversaciones)) {
        lista = guardado.conversaciones.filter(esConversacion).filter(vigente).slice(0, MAX_CONVERSACIONES);
        idActiva = typeof guardado.activa === 'string' ? guardado.activa : '';
      }
    } catch { /* historial dañado: se intenta migrar el anterior */ }
    if (!lista.length) {
      try {
        const anterior = JSON.parse(localStorage.getItem(HISTORIAL_ANTERIOR) || '[]');
        if (Array.isArray(anterior)) {
          const previos = anterior.filter(esMensaje).slice(-MAX_MENSAJES);
          if (previos.length) { const id = nuevoId(); lista = [{ id, titulo: tituloDe(previos), actualizada: new Date().toISOString(), mensajes: previos }]; idActiva = id; }
        }
      } catch { /* un historial antiguo inválido no impide abrir el chat */ }
    }
    if (!lista.length) { const id = nuevoId(); lista = [{ id, titulo: 'Nueva conversación', actualizada: new Date().toISOString(), mensajes: [] }]; idActiva = id; }
    if (!lista.some((c) => c.id === idActiva)) idActiva = lista[0].id;
    setConversaciones(lista);
    setActivaId(idActiva);
    idActual.current = idActiva;
    const v = window as VentanaVoz;
    setVozDisponible(Boolean(v.SpeechRecognition || v.webkitSpeechRecognition));
    setCargado(true);
    return () => { reconocimiento.current?.abort(); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); };
  }, []);

  // Se guarda en el navegador (máx. 20 conversaciones, caducan a las 24 h)
  useEffect(() => {
    if (!cargado) return;
    try {
      const seguras = [...conversaciones].sort((a, b) => b.actualizada.localeCompare(a.actualizada)).slice(0, MAX_CONVERSACIONES).map((c) => ({
        ...c, mensajes: c.mensajes.slice(-MAX_MENSAJES).map((m) => ({ ...m, resultado: m.resultado ? { ...m.resultado, filas: m.resultado.filas.slice(0, 20) } : undefined })),
      }));
      localStorage.setItem(HISTORIAL_CHAT, JSON.stringify({ version: 1, activa: activaId, conversaciones: seguras }));
    } catch { /* el chat sigue funcionando sin almacenamiento */ }
  }, [conversaciones, activaId, cargado]);

  useEffect(() => { finChat.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [mensajes, cargando]);

  const agregarMensaje = (mensaje: Mensaje) => {
    const id = idActual.current || activaId;
    const fecha = new Date().toISOString();
    setConversaciones((actuales) => {
      const lista = actuales.some((c) => c.id === id) ? actuales : [{ id, titulo: 'Nueva conversación', actualizada: fecha, mensajes: [] }, ...actuales];
      return lista.map((c) => {
        if (c.id !== id) return c;
        const ms = [...c.mensajes, mensaje].slice(-MAX_MENSAJES);
        return { ...c, titulo: c.titulo === 'Nueva conversación' ? tituloDe(ms) : c.titulo, actualizada: fecha, mensajes: ms };
      }).sort((a, b) => b.actualizada.localeCompare(a.actualizada)).slice(0, MAX_CONVERSACIONES);
    });
  };

  const dictar = () => {
    const v = window as VentanaVoz;
    const Constructor = v.SpeechRecognition || v.webkitSpeechRecognition;
    if (!Constructor) { setErrorVoz('El dictado no está disponible en este navegador. Escribe tu pregunta.'); return; }
    if (escuchando) { reconocimiento.current?.stop(); return; }
    setErrorVoz('');
    const motor = new Constructor();
    motor.lang = 'es-PE'; motor.continuous = false; motor.interimResults = false; motor.maxAlternatives = 1;
    motor.onresult = (e) => {
      const texto = Array.from(e.results).map((r) => r[0]?.transcript || '').join(' ').trim();
      if (texto) setBorrador((a) => (a ? a + ' ' + texto : texto));
    };
    motor.onerror = (e) => setErrorVoz(e.error === 'not-allowed' ? 'Permite el acceso al micrófono para dictar.' : 'No se pudo transcribir el audio. Escribe tu pregunta.');
    motor.onend = () => { setEscuchando(false); reconocimiento.current = null; };
    reconocimiento.current = motor;
    try { motor.start(); setEscuchando(true); } catch { reconocimiento.current = null; setEscuchando(false); setErrorVoz('No se pudo iniciar el micrófono. Inténtalo otra vez.'); }
  };

  const leer = (id: string, texto: string) => {
    if (!('speechSynthesis' in window)) { setErrorVoz('La lectura en voz alta no está disponible en este navegador.'); return; }
    if (hablandoId === id) { window.speechSynthesis.cancel(); setHablandoId(null); return; }
    window.speechSynthesis.cancel();
    const voz = new SpeechSynthesisUtterance(texto);
    voz.lang = 'es-PE'; voz.onend = () => setHablandoId(null); voz.onerror = () => setHablandoId(null);
    setHablandoId(id);
    window.speechSynthesis.speak(voz);
  };

  const contexto = (): Turno[] => mensajes.flatMap((m): Turno[] => {
    if (m.autor === 'usuario') return [{ role: 'user', content: m.texto.slice(0, 1200) }];
    if (!m.esError) return [{ role: 'assistant', content: (m.resultado?.sql ? 'Consulta anterior validada: ' + m.resultado.sql.slice(0, 1000) : m.texto).slice(0, 1200) }];
    return [];
  }).slice(-8);

  const consultar = async (cuerpo: ConsultaBody) => {
    const pregunta = cuerpo.modo === 'predefinida' ? preguntas.find((p) => p.query_id === cuerpo.id)?.pregunta || '' : (cuerpo.pregunta || '').trim();
    if (!pregunta || cargando) return;
    const historial = contexto();
    setCargando(true);
    agregarMensaje({ id: nuevoId(), autor: 'usuario', texto: pregunta });
    try {
      const r = await fetch('/api/py/consulta', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...cuerpo, ...(cuerpo.modo === 'ia' ? { historial } : {}) }),
      });
      const datos = await r.json();
      if (!r.ok) throw new Error(typeof datos.detail === 'string' ? datos.detail : 'No se pudo completar la consulta.');
      const resultado = datos as Res;
      const texto = resultado.respuesta || (resultado.valido ? 'Encontré este resultado en los datos disponibles.' : 'No ejecuté la consulta porque el SQL no pasó la validación de solo lectura.');
      agregarMensaje({ id: nuevoId(), autor: 'asistente', texto, resultado });
    } catch (error) {
      agregarMensaje({ id: nuevoId(), autor: 'asistente', texto: String((error as Error).message || 'Ocurrió un error al consultar.'), esError: true });
    } finally { setCargando(false); }
  };

  // Una pregunta predefinida se resuelve sin IA; el resto va al modelo de lenguaje
  const preguntar = (texto: string) => {
    const pre = preguntas.find((p) => p.pregunta === texto && p.query_id);
    void consultar(pre ? { modo: 'predefinida', id: pre.query_id! } : { modo: 'ia', pregunta: texto });
  };

  useEffect(() => {
    if (!pendiente || !cargado || cargando) return;
    preguntar(pendiente.texto);
    onConsumida();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendiente, cargado, cargando, preguntas]);

  const enviar = () => { const p = borrador.trim(); if (!p || cargando) return; setBorrador(''); void consultar({ modo: 'ia', pregunta: p }); };
  const alEnviar = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); enviar(); };
  const alTeclear = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } };

  const nueva = () => {
    if (cargando) return;
    reconocimiento.current?.stop(); window.speechSynthesis?.cancel();
    const id = nuevoId();
    setConversaciones((a) => [{ id, titulo: 'Nueva conversación', actualizada: new Date().toISOString(), mensajes: [] }, ...a.filter((c) => c.mensajes.length > 0)].slice(0, MAX_CONVERSACIONES));
    setActivaId(id); idActual.current = id; setBorrador(''); setErrorVoz(''); setVerHistorial(false);
  };
  const abrir = (c: Conversacion) => { if (cargando) return; setActivaId(c.id); idActual.current = c.id; setErrorVoz(''); setVerHistorial(false); };
  const borrar = (id: string) => {
    if (cargando) return;
    setConversaciones((a) => a.filter((c) => c.id !== id));
    if (id === activaId) nueva();
  };

  const subtitulo = servidor.cargando ? 'Conectando…'
    : servidor.disponible ? `${servidor.modelo || servidor.proveedor} · 1 herramienta · solo lectura`
      : 'Consultas rápidas · 1 herramienta · solo lectura';

  const forma = variante === 'completo' ? 'h-[calc(100vh-112px)]' : variante === 'panel' ? 'h-[calc(100vh-24px)]' : 'h-full !rounded-none sm:!rounded-[26px] !bg-[#120d1d]/90';

  return (
    <section aria-label="Asistente de datos de AulaActiva" className={'vidrio flex min-h-0 flex-col overflow-hidden !rounded-[26px] ' + forma}>
      <header className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
        <LogoAgente className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-white">Asistente de datos</p>
          <p className="truncate text-[11px] text-white/45">{subtitulo}</p>
        </div>
        <button type="button" onClick={() => setVerHistorial((v) => !v)} aria-expanded={verHistorial} aria-label="Historial de conversaciones" className="relative grid h-9 w-9 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white">
          <Icono nombre="historial" className="h-[18px] w-[18px]" />
          {conMensajes.length > 0 && <span className="tabular absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-acento px-1 text-[9px] font-semibold text-white">{conMensajes.length}</span>}
        </button>
        <button type="button" onClick={() => activa && descargarJson(`conversacion-${activa.id.slice(0, 8)}.json`, activa)} disabled={!mensajes.length} aria-label="Descargar conversación en JSON" className="grid h-9 w-9 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-30">
          <Icono nombre="descargar" className="h-[18px] w-[18px]" />
        </button>
        <button type="button" onClick={nueva} disabled={cargando} aria-label="Nueva conversación" className="grid h-9 w-9 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-30">
          <Icono nombre="nuevo" className="h-[18px] w-[18px]" />
        </button>
        {onCerrar && (
          <button type="button" onClick={onCerrar} aria-label="Cerrar asistente" className="grid h-9 w-9 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white">
            <Icono nombre="cerrar" className="h-[18px] w-[18px]" />
          </button>
        )}
      </header>

      <AnimatePresence initial={false}>
        {verHistorial && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="border-b border-white/[0.08] bg-black/15">
            <div className="max-h-64 space-y-1 overflow-y-auto p-2">
              {conMensajes.map((c) => (
                <div key={c.id} className={'group flex items-center gap-1 rounded-2xl transition ' + (c.id === activaId ? 'bg-white/10' : 'hover:bg-white/[0.06]')}>
                  <button type="button" onClick={() => abrir(c)} disabled={cargando} className="min-w-0 flex-1 px-3 py-2 text-left">
                    <span className="block truncate text-xs font-medium text-white">{c.titulo}</span>
                    <span className="tabular block text-[10px] text-white/35">{fechaCorta(c.actualizada)} · {c.mensajes.filter((m) => m.autor === 'usuario').length} preguntas</span>
                  </button>
                  <button type="button" onClick={() => borrar(c.id)} aria-label={`Borrar conversación ${c.titulo}`} className="mr-1 grid h-8 w-8 place-items-center rounded-full text-white/40 opacity-0 transition hover:bg-white/10 hover:text-alto focus:opacity-100 group-hover:opacity-100">
                    <Icono nombre="borrar" className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {!conMensajes.length && <p className="px-3 py-4 text-xs text-white/35">Aún no hay conversaciones guardadas.</p>}
              <p className="px-3 pb-1 pt-1 text-[10px] text-white/30">Se guardan solo en este navegador durante 24 horas.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {errorCarga && <p role="status" className="mx-4 mt-3 rounded-2xl bg-medio/10 p-3 text-xs text-medio">{errorCarga}</p>}

      <div aria-live="polite" className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5">
        {mensajes.length === 0 && (
          <div className="mx-auto flex max-w-md flex-col items-center py-8 text-center">
            <LogoAgente className="h-16 w-16" />
            <p className="mt-5 text-lg font-semibold tracking-tight text-white">Hola, ¿qué quieres entender?</p>
            <p className="mt-1 text-xs leading-relaxed text-white/45">Consulta el riesgo de renovación, las tutorías, el plan o el funcionamiento de AulaActiva. Las consultas son de solo lectura.</p>
          </div>
        )}
        {mensajes.map((m) => {
          const r = m.resultado;
          const filas = r ? r.filas.map((f) => Object.fromEntries(r.columnas.map((c, i) => [c, f[i]]))) : [];
          const esUsuario = m.autor === 'usuario';
          return (
            <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className={'flex gap-2.5 ' + (esUsuario ? 'justify-end' : 'justify-start')}>
              {!esUsuario && <LogoAgente className="mt-0.5 h-7 w-7" />}
              <div className={'min-w-0 max-w-[88%] rounded-3xl px-4 py-3 ' + (esUsuario ? 'rounded-br-lg bg-acento text-white' : m.esError ? 'rounded-bl-lg bg-alto/10 text-alto' : 'rounded-bl-lg bg-white/[0.07] text-white/85')}>
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{m.texto}</p>
                {r && r.sql && <PildoraHerramienta resultado={r} />}
                {r && r.valido && r.columnas.length > 0 && <div className="mt-3"><Tabla filas={filas} max={20} /></div>}
                {r && !r.valido && r.motivo && <p className="mt-2 text-xs text-alto">{r.motivo}</p>}
                {!esUsuario && !m.esError && (
                  <button type="button" onClick={() => leer(m.id, m.texto)} aria-label={hablandoId === m.id ? 'Detener lectura' : 'Escuchar respuesta'} className="mt-2 inline-flex items-center gap-1 text-[10px] text-white/35 transition hover:text-white">
                    <Icono nombre="altavoz" className="h-3.5 w-3.5" />{hablandoId === m.id ? 'Detener' : 'Escuchar'}
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
        {cargando && (
          <div className="flex gap-2.5"><LogoAgente className="mt-0.5 h-7 w-7" /><div className="rounded-3xl rounded-bl-lg bg-white/[0.07] px-4 py-3"><p className="text-xs text-white/45">Revisando los datos de AulaActiva…</p><PildoraHerramienta corriendo /></div></div>
        )}
        <div ref={finChat} />
      </div>

      <div className="px-3 pb-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {sugerencias.map((s) => (
            <button key={s.id} type="button" disabled={cargando} onClick={() => preguntar(s.pregunta)} className="shrink-0 rounded-full bg-white/[0.06] px-3 py-1.5 text-[11px] text-white/65 transition hover:bg-white/[0.12] hover:text-white disabled:opacity-40">{s.pregunta}</button>
          ))}
        </div>
        <form onSubmit={alEnviar} className="flex items-end gap-1.5 rounded-[26px] border border-white/10 bg-white/[0.06] p-1.5">
          <button type="button" onClick={dictar} disabled={!vozDisponible || cargando} aria-pressed={escuchando} aria-label={escuchando ? 'Detener dictado' : 'Dictar pregunta'}
            className={'grid h-9 w-9 shrink-0 place-items-center rounded-full transition disabled:opacity-30 ' + (escuchando ? 'bg-alto/20 text-alto' : 'text-white/60 hover:bg-white/10 hover:text-white')}>
            <Icono nombre="microfono" className="h-[18px] w-[18px]" />
          </button>
          <label htmlFor="pregunta-libre" className="sr-only">Escribe o dicta tu pregunta</label>
          <textarea id="pregunta-libre" value={borrador} onChange={(e) => setBorrador(e.target.value)} onKeyDown={alTeclear} rows={1} maxLength={2000} placeholder={escuchando ? 'Te escucho…' : 'Escribe tu pregunta…'}
            className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-sm text-white outline-none placeholder:text-white/35" />
          <button type="submit" disabled={cargando || !borrador.trim()} aria-label="Enviar pregunta" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-acento text-white transition hover:brightness-110 disabled:opacity-30">
            <Icono nombre="enviar" className="h-[18px] w-[18px]" />
          </button>
        </form>
        {errorVoz && <p role="status" className="mt-2 px-2 text-[11px] text-medio">{errorVoz}</p>}
      </div>
    </section>
  );
}
