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
type Registro = { pregunta: string; modo: string; estado: string };
type Proveedor = 'openai' | 'gemini' | 'anthropic';
type Credenciales = { proveedor: Proveedor; modelo: string; api_key: string };
type Mensaje = {
  id: string;
  autor: 'usuario' | 'asistente';
  texto: string;
  resultado?: Res;
  esError?: boolean;
};
type ConsultaBody = { modo: 'ia' | 'predefinida'; id?: number; pregunta?: string };

const nombresProveedor: Record<Proveedor, string> = {
  openai: 'OpenAI',
  gemini: 'Gemini',
  anthropic: 'Anthropic',
};
const modelosSugeridos: Record<Proveedor, string> = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-3.8-flash',
  anthropic: 'claude-haiku-4-5-20251001',
};

function esProveedor(valor: string): valor is Proveedor {
  return valor === 'openai' || valor === 'gemini' || valor === 'anthropic';
}

export default function Pregunta() {
  const [preguntas, setPreguntas] = useState<{ id: number; pregunta: string }[]>([]);
  const [modoServidor, setModoServidor] = useState({ cargando: true, disponible: false, proveedor: 'ninguno' });
  const [credenciales, setCredenciales] = useState<Credenciales | null>(null);
  const [proveedor, setProveedor] = useState<Proveedor>('gemini');
  const [modelo, setModelo] = useState('');
  const [claveBorrador, setClaveBorrador] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
  const [configAbierta, setConfigAbierta] = useState(false);
  const [errorConfig, setErrorConfig] = useState('');
  const [borrador, setBorrador] = useState('');
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [errorCarga, setErrorCarga] = useState('');
  const [cargando, setCargando] = useState(false);
  const [registro, setRegistro] = useState<Registro[]>([]);
  const finChat = useRef<HTMLDivElement>(null);

  const iaActiva = Boolean(credenciales) || modoServidor.disponible;
  const proveedorActivo = credenciales?.proveedor ?? modoServidor.proveedor;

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
      .then((m) => setModoServidor({ cargando: false, disponible: Boolean(m.ia_disponible), proveedor: m.proveedor || 'ninguno' }))
      .catch(() => setModoServidor({ cargando: false, disponible: false, proveedor: 'ninguno' }));

    // Solo se conserva el historial de preguntas en este navegador; la clave API nunca se guarda aquí.
    try {
      const guardado = JSON.parse(localStorage.getItem('registro_consultas') || '[]');
      if (Array.isArray(guardado)) setRegistro(guardado);
    } catch {
      // Se inicia un historial vacío si el almacenamiento está dañado o deshabilitado.
    }
  }, []);

  useEffect(() => {
    finChat.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mensajes, cargando]);

  const abrirConfiguracion = () => {
    const actual = credenciales?.proveedor ?? modoServidor.proveedor;
    setProveedor(esProveedor(actual) ? actual : 'gemini');
    setModelo(credenciales?.modelo ?? '');
    setClaveBorrador('');
    setErrorConfig('');
    setConfigAbierta(true);
  };

  const guardarConfiguracion = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const clave = claveBorrador.trim();
    if (!clave) {
      setErrorConfig('Pega una clave API para continuar.');
      return;
    }
    setCredenciales({ proveedor, modelo: modelo.trim(), api_key: clave });
    setClaveBorrador('');
    setErrorConfig('');
    setConfigAbierta(false);
  };

  const quitarClave = () => {
    setCredenciales(null);
    setModelo('');
    setClaveBorrador('');
  };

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
      const nuevoRegistro = [
        {
          pregunta: resultado.pregunta,
          modo: resultado.modo,
          estado: resultado.valido ? 'aprobada' : 'bloqueada (' + resultado.categoria + ')',
        },
        ...registro,
      ].slice(0, 20);
      setRegistro(nuevoRegistro);
      try {
        localStorage.setItem('registro_consultas', JSON.stringify(nuevoRegistro));
      } catch {
        // La consulta sigue disponible aunque el navegador no permita guardar historial.
      }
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className={'mt-1 h-2.5 w-2.5 shrink-0 rounded-full ' + (iaActiva ? 'bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.8)]' : 'bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.7)]')} />
          <div>
            <p className="text-sm font-medium text-white">
              {modoServidor.cargando ? 'Revisando el asistente…' : credenciales ? 'Clave configurada · ' + nombresProveedor[credenciales.proveedor] : iaActiva ? 'Pregunta libre activa · ' + (nombresProveedor[proveedorActivo as Proveedor] || proveedorActivo) : 'Asistente listo para configurar'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {iaActiva
                ? credenciales ? 'Se comprobará al hacer la primera pregunta. La clave se mantiene solo en esta página durante esta visita.' : 'La IA está configurada en el servidor.'
                : 'Las preguntas sugeridas funcionan sin clave. Configura una API para preguntar con tus propias palabras.'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={abrirConfiguracion} className="rounded-full border border-violet-300/30 bg-violet-400/10 px-4 py-2 text-xs font-medium text-violet-100 transition hover:bg-violet-400/20">
            {credenciales ? 'Cambiar clave o modelo' : 'Configurar API'}
          </button>
          {credenciales && (
            <button type="button" onClick={quitarClave} className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 transition hover:bg-white/10">
              Quitar clave
            </button>
          )}
        </div>
      </div>

      {errorCarga && <p role="status" className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">{errorCarga}</p>}

      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-slate-200">Preguntas sugeridas</p>
          <p className="text-xs text-slate-500">Puedes usar una sugerencia o escribir tu propia pregunta abajo.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {preguntas.map((q) => (
            <button
              key={q.id}
              type="button"
              disabled={cargando}
              onClick={() => void consultar({ modo: 'predefinida', id: q.id })}
              className="rounded-full border border-white/10 bg-white/[0.02] px-3 py-2 text-left text-xs leading-relaxed text-slate-300 transition hover:border-violet-300/30 hover:bg-violet-400/10 hover:text-white disabled:cursor-wait disabled:opacity-50"
            >
              {q.pregunta}
            </button>
          ))}
        </div>
      </div>

      <section aria-label="Chat de consultas" className="overflow-hidden rounded-3xl border border-white/10 bg-[#0b0812]/80 shadow-[0_20px_60px_-30px_rgba(167,139,250,0.4)]">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-violet-300/20 bg-violet-400/10 text-lg text-violet-200">✦</span>
            <div>
              <p className="text-sm font-medium text-white">Copiloto AulaActiva</p>
              <p className="text-xs text-slate-500">Respuestas basadas en los datos del proyecto</p>
            </div>
          </div>
          <span className="hidden rounded-full border border-emerald-300/15 bg-emerald-300/5 px-3 py-1 text-[11px] text-emerald-200 sm:inline-flex">SQL de solo lectura</span>
        </header>

        <div aria-live="polite" className="max-h-[34rem] min-h-[18rem] space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {mensajes.length === 0 && (
            <div className="mx-auto flex min-h-[16rem] max-w-md flex-col items-center justify-center text-center">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-400/15 to-fuchsia-400/10 text-2xl text-violet-200">✦</div>
              <p className="text-base font-medium text-white">¿Qué quieres saber de AulaActiva?</p>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Prueba una pregunta sugerida o escribe una consulta en el cuadro de abajo. Las consultas se validan antes de leer los datos.
              </p>
            </div>
          )}

          {mensajes.map((mensaje) => {
            const resultado = mensaje.resultado;
            const filas = resultado
              ? resultado.filas.map((fila) => Object.fromEntries(resultado.columnas.map((columna, indice) => [columna, fila[indice]])))
              : [];
            const esUsuario = mensaje.autor === 'usuario';
            const claseMensaje = esUsuario
              ? 'rounded-br-md border border-violet-300/20 bg-violet-500/15 text-violet-50'
              : mensaje.esError
                ? 'rounded-bl-md border border-red-300/20 bg-red-500/10 text-red-100'
                : 'rounded-bl-md border border-white/10 bg-white/[0.045] text-slate-200';
            return (
              <div key={mensaje.id} className={'flex gap-3 ' + (esUsuario ? 'justify-end' : 'justify-start')}>
                {!esUsuario && <span aria-hidden="true" className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-400/10 text-sm text-violet-200">✦</span>}
                <div className={'min-w-0 max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[84%] ' + claseMensaje}>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{mensaje.texto}</p>
                  {resultado && (
                    <div className="mt-3 space-y-3">
                      {resultado.valido ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded-full border border-emerald-300/20 bg-emerald-300/5 px-2.5 py-1 text-emerald-200">Validación aprobada</span>
                            <span className="text-slate-400">{resultado.filas.length} {resultado.filas.length === 1 ? 'fila' : 'filas'}</span>
                          </div>
                          <Tabla filas={filas} />
                        </>
                      ) : (
                        <p className="text-xs text-red-200">Motivo: {resultado.motivo}</p>
                      )}
                      <details className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                        <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-200">Ver SQL generado</summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-300">{resultado.sql}</pre>
                      </details>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {cargando && (
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-lg bg-violet-400/10 text-sm text-violet-200">✦</span>
              <div className="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.045] px-4 py-3 text-sm text-slate-400">
                Revisando los datos y validando la consulta…
              </div>
            </div>
          )}
          <div ref={finChat} />
        </div>

        <form onSubmit={enviarFormulario} className="border-t border-white/10 bg-black/20 p-3 sm:p-4">
          <label htmlFor="pregunta-libre" className="sr-only">Escribe tu pregunta sobre AulaActiva</label>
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
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-[11px] text-slate-500">Enter para enviar · Shift + Enter para una nueva línea</span>
            <button
              type="submit"
              disabled={cargando}
              className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-5 py-2 text-xs font-medium text-white shadow-[0_0_24px_rgba(167,139,250,0.25)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
            >
              {cargando ? 'Consultando…' : iaActiva ? 'Enviar pregunta' : 'Configurar IA'}
            </button>
          </div>
        </form>
      </section>

      {registro.length > 0 && (
        <div className="border-t border-white/10 pt-5">
          <p className="mb-2 text-sm font-medium text-slate-200">Consultas recientes en este navegador</p>
          <Tabla filas={registro} />
        </div>
      )}

      {configAbierta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(evento) => {
          if (evento.target === evento.currentTarget) {
            setClaveBorrador('');
            setConfigAbierta(false);
          }
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="configurar-ia-titulo" className="my-auto w-full max-w-lg rounded-3xl border border-white/10 bg-[#15101f] p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-violet-200">Asistente de AulaActiva</p>
                <h3 id="configurar-ia-titulo" className="mt-2 text-xl font-medium text-white">Configurar proveedor de IA</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">Elige de qué servicio es tu clave y pégala para activar las preguntas libres.</p>
              </div>
              <button type="button" aria-label="Cerrar formulario" onClick={() => { setClaveBorrador(''); setConfigAbierta(false); }} className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/10">Cerrar</button>
            </div>

            <form onSubmit={guardarConfiguracion} className="mt-6 space-y-4">
              <div>
                <label htmlFor="proveedor-ia" className="mb-1.5 block text-xs font-medium text-slate-300">Proveedor</label>
                <select id="proveedor-ia" value={proveedor} onChange={(evento) => { setProveedor(evento.target.value as Proveedor); setModelo(''); }} className="w-full rounded-xl border border-white/10 bg-[#20192d] px-3 py-2.5 text-sm outline-none focus:border-violet-300/40">
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic Claude</option>
                </select>
              </div>

              <div>
                <label htmlFor="modelo-ia" className="mb-1.5 block text-xs font-medium text-slate-300">Modelo <span className="font-normal text-slate-500">(opcional)</span></label>
                <input id="modelo-ia" value={modelo} onChange={(evento) => setModelo(evento.target.value)} placeholder={modelosSugeridos[proveedor]} maxLength={120} className="w-full rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2.5 text-sm outline-none placeholder:text-slate-500 focus:border-violet-300/40" />
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">Si lo dejas vacío, se usa el modelo predeterminado para {nombresProveedor[proveedor]}.</p>
              </div>

              <div>
                <label htmlFor="clave-ia" className="mb-1.5 block text-xs font-medium text-slate-300">Clave API</label>
                <div className="flex gap-2">
                  <input
                    id="clave-ia"
                    type={mostrarClave ? 'text' : 'password'}
                    value={claveBorrador}
                    onChange={(evento) => { setClaveBorrador(evento.target.value); setErrorConfig(''); }}
                    placeholder="Pega aquí tu clave API"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={512}
                    required
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2.5 text-sm outline-none placeholder:text-slate-500 focus:border-violet-300/40"
                  />
                  <button type="button" onClick={() => setMostrarClave((actual) => !actual)} className="rounded-xl border border-white/10 px-3 text-xs text-slate-300 hover:bg-white/10">{mostrarClave ? 'Ocultar' : 'Mostrar'}</button>
                </div>
              </div>

              <p className="rounded-xl border border-violet-300/10 bg-violet-300/5 p-3 text-xs leading-relaxed text-slate-300">
                La clave se mantiene solo en la memoria de esta página y se envía al servidor para cada pregunta. Se comprobará al enviar la primera pregunta; no se escribe en el almacenamiento local ni en el repositorio. Al recargar o salir de esta página tendrás que pegarla de nuevo.
              </p>
              {errorConfig && <p role="alert" className="text-sm text-red-300">{errorConfig}</p>}

              <div className="flex flex-col-reverse justify-end gap-2 pt-1 sm:flex-row">
                <button type="button" onClick={() => { setClaveBorrador(''); setConfigAbierta(false); }} className="rounded-full border border-white/10 px-5 py-2.5 text-sm text-slate-300 hover:bg-white/10">Cancelar</button>
                <button type="submit" className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-5 py-2.5 text-sm font-medium text-white shadow-[0_0_24px_rgba(167,139,250,0.25)] hover:brightness-110">Guardar y activar</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
