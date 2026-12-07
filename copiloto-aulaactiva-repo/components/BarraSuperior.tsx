'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '@/components/Iconos';
import type { EstadoServidor } from '@/components/AgentChat';
import { CARTERA, coincide } from '@/lib/cartera';
import { COLOR_NIVEL, nivelDe, num, pct } from '@/lib/formato';

export default function BarraSuperior({ titulo, subtitulo, modelo, servidor, agenteAbierto, onAgente, onMenu, busqueda, onBusqueda, onAbrir }: {
  titulo: string; subtitulo: string; modelo: string; servidor: EstadoServidor; agenteAbierto: boolean;
  onAgente: () => void; onMenu: () => void; busqueda: string; onBusqueda: (t: string) => void; onAbrir: (id: string) => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [foco, setFoco] = useState(false);

  // Atajo Ctrl K / ⌘ K para buscar
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); campo.current?.focus(); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const resultados = useMemo(() => (busqueda.trim() ? CARTERA.filter((s) => coincide(s, busqueda)).slice(0, 6) : []), [busqueda]);

  const llm = servidor.cargando ? { color: 'bg-white/35', texto: 'conectando' }
    : servidor.error ? { color: 'bg-alto', texto: 'sin conexión' }
      : servidor.disponible ? { color: 'bg-bajo', texto: 'en línea' } : { color: 'bg-white/35', texto: 'en espera' };

  return (
    <header className="vidrio sticky top-3 z-30 flex items-center gap-3 !rounded-[24px] px-3 py-2.5 sm:px-4">
      <button type="button" onClick={onMenu} aria-label="Abrir menú" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 lg:hidden">
        <Icono nombre="menu" className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] font-semibold tracking-tight text-white">{titulo}</h1>
        <p className="tabular truncate text-xs text-white/45">{subtitulo}</p>
      </div>

      <div className="relative hidden md:block">
        <label className="flex w-[260px] items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-2 xl:w-[320px]">
          <Icono nombre="buscar" className="h-4 w-4 shrink-0 text-white/40" />
          <span className="sr-only">Buscar suscriptor</span>
          <input ref={campo} value={busqueda} onChange={(e) => onBusqueda(e.target.value)} onFocus={() => setFoco(true)} onBlur={() => setTimeout(() => setFoco(false), 150)}
            placeholder="Buscar por ID, área, región o segmento" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35" />
          <kbd className="shrink-0 rounded-md border border-white/15 px-1.5 py-0.5 text-[10px] text-white/45">Ctrl K</kbd>
        </label>
        {foco && resultados.length > 0 && (
          <ul className="vidrio absolute left-0 right-0 top-12 z-40 !rounded-[20px] !bg-[#15101f]/95 p-1.5">
            {resultados.map((s) => (
              <li key={s.id_cliente}>
                <button type="button" onMouseDown={() => onAbrir(s.id_cliente)} className="flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left hover:bg-white/10">
                  <span className="min-w-0"><span className="tabular block text-sm text-white">{s.id_cliente}</span><span className="block truncate text-[11px] text-white/45">{s.area_principal} · {s.region}</span></span>
                  <span className="tabular text-xs font-semibold" style={{ color: COLOR_NIVEL[nivelDe(s.p_churn)] }}>{pct(s.p_churn)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <span className="hidden shrink-0 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-white/65 xl:inline">{modelo}</span>
      <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-white/65 sm:inline-flex" title={servidor.disponible ? `${servidor.proveedor} ${servidor.modelo}` : 'Asistente con consultas rápidas'}>
        <span className={'h-2 w-2 rounded-full ' + llm.color} />LLM {llm.texto}
      </span>
      <button type="button" onClick={onAgente} aria-pressed={agenteAbierto} aria-label={agenteAbierto ? 'Cerrar asistente' : 'Abrir asistente'}
        className={'grid h-10 w-10 shrink-0 place-items-center rounded-full transition ' + (agenteAbierto ? 'bg-white text-black' : 'bg-white/[0.08] text-white/75 hover:bg-white/15')}>
        <Icono nombre="asistente" className="h-5 w-5" />
      </button>
      <span className="sr-only">{num(CARTERA.length)} suscriptores</span>
    </header>
  );
}
