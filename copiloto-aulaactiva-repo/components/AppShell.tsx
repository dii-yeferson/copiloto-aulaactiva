'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PESTANAS } from '@/lib/pestanas';

const GRUPOS = ['Inicio', 'Decisiones', 'Operación y gobierno', 'Asistente'];

function Icono({ ruta, className = 'h-[18px] w-[18px]' }: { ruta: string; className?: string }) {
  const comun = { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  if (ruta === '/') return <svg {...comun}><path d="m3.5 10 8.5-7 8.5 7v10a1 1 0 0 1-1 1h-5.5v-6h-4v6H4.5a1 1 0 0 1-1-1z" /></svg>;
  if (ruta === '/suscriptores') return <svg {...comun}><circle cx="9" cy="8" r="3.3" /><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.7M18 14a5 5 0 0 1 3 4.5" /></svg>;
  if (ruta === '/demanda') return <svg {...comun}><path d="M4 19V5M4 19h17M7 15l4-4 3 2 6-7" /><path d="M17 6h3v3" /></svg>;
  if (ruta === '/plan') return <svg {...comun}><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="M8 9h8M8 13h3M15 13l1.5 1.5L19 12" /></svg>;
  if (ruta === '/control') return <svg {...comun}><path d="M4 18V6m0 12h16M7 14l3-4 3 2 5-6" /><circle cx="18" cy="6" r="1" /></svg>;
  if (ruta === '/gobierno') return <svg {...comun}><path d="M12 3 20 6v5c0 5-3.4 8.1-8 10-4.6-1.9-8-5-8-10V6z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg>;
  return <svg {...comun}><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-3.5 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h8M8 14h5" /></svg>;
}

function MenuItem({ ruta, compact, onNavigate }: { ruta: string; compact: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const pestana = PESTANAS.find((item) => item.ruta === ruta);
  if (!pestana) return null;
  const activa = pathname === ruta;
  return (
    <Link href={ruta} onClick={onNavigate} title={compact ? pestana.nombre : undefined} aria-current={activa ? 'page' : undefined}
      className={'group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[13px] transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 ' + (activa
        ? 'border border-violet-200/15 bg-gradient-to-r from-violet-400/[0.15] to-fuchsia-400/[0.07] text-white shadow-[0_8px_24px_-18px_rgba(167,139,250,.8)]'
        : 'border border-transparent text-slate-400 hover:border-white/[0.07] hover:bg-white/[0.045] hover:text-slate-100')}>
      {activa && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-gradient-to-b from-violet-300 to-fuchsia-400" />}
      <span className={'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition ' + (activa ? 'bg-violet-200/[0.09] text-violet-100' : 'text-slate-500 group-hover:text-slate-200')}><Icono ruta={ruta} /></span>
      {!compact && <span className="min-w-0 flex-1 truncate font-medium">{pestana.nombre}</span>}
      {!compact && pestana.semana && <span className={'shrink-0 text-[10px] tabular-nums ' + (activa ? 'text-violet-200/80' : 'text-slate-600')}>{pestana.semana}</span>}
    </Link>
  );
}

function ContenidoMenu({ compacto, alNavegar }: { compacto: boolean; alNavegar?: () => void }) {
  return <nav aria-label="Secciones del aplicativo" className="space-y-5">
    {GRUPOS.map((grupo) => {
      const items = PESTANAS.filter((item) => item.grupo === grupo);
      if (!items.length) return null;
      return <div key={grupo}>
        {!compacto && <p className="mb-2 px-3 text-[9px] font-semibold uppercase tracking-[0.17em] text-slate-600">{grupo}</p>}
        <ul className="space-y-1">{items.map((item) => <li key={item.ruta}><MenuItem ruta={item.ruta} compact={compacto} onNavigate={alNavegar} /></li>)}</ul>
      </div>;
    })}
  </nav>;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [compacto, setCompacto] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const pestanaActual = PESTANAS.find((item) => item.ruta === pathname);

  return (
    <div className="relative min-h-screen md:flex">
      <div aria-hidden="true" className="fondo-brillos" />
      <aside className={'app-sidebar relative z-10 hidden shrink-0 flex-col border-r border-white/[0.075] transition-[width] duration-300 md:sticky md:top-0 md:flex md:h-screen ' + (compacto ? 'md:w-[5.25rem]' : 'md:w-[17rem]')}>
        <div className={'flex h-[4.5rem] items-center border-b border-white/[0.075] ' + (compacto ? 'justify-center px-2' : 'gap-3 px-5')}>
          <Link href="/" aria-label="Copiloto AulaActiva, inicio" className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
            <span aria-hidden="true" className="orbe relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white">A</span>
            {!compacto && <span className="min-w-0"><span className="block truncate text-[13px] font-semibold tracking-tight text-white">AulaActiva</span><span className="block text-[10px] text-slate-500">Copiloto de decisiones</span></span>}
          </Link>
        </div>
        <div className={'flex-1 overflow-y-auto py-5 ' + (compacto ? 'px-2' : 'px-3')}><ContenidoMenu compacto={compacto} /></div>
        <div className={'border-t border-white/[0.075] py-3 ' + (compacto ? 'px-2' : 'px-3')}>
          <div className={'mb-2 flex items-center rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 ' + (compacto ? 'justify-center px-1' : 'gap-2.5')} title={compacto ? 'Grupo 5 · TECSUP 2026-II' : undefined}>
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,.65)]" />
            {!compacto && <span className="min-w-0 text-[10px] leading-relaxed text-slate-500">Grupo 5 <span className="text-slate-700">·</span> TECSUP 2026-II</span>}
          </div>
          <button type="button" onClick={() => setCompacto((value) => !value)} aria-label={compacto ? 'Expandir menú lateral' : 'Contraer menú lateral'} aria-expanded={!compacto}
            className={'hidden min-h-9 w-full items-center rounded-lg text-[11px] text-slate-500 transition hover:bg-white/[0.045] hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 md:flex ' + (compacto ? 'justify-center' : 'gap-2 px-3')}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className={'h-4 w-4 transition ' + (compacto ? 'rotate-180' : '')} fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m14.5 5-7 7 7 7M4 5v14" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {!compacto && <span>Contraer menú</span>}
          </button>
        </div>
      </aside>

      <div className="relative z-[1] min-w-0 flex-1">
        <header className="app-topbar sticky top-0 z-20 flex h-[4.5rem] items-center justify-between gap-3 border-b border-white/[0.075] px-4 backdrop-blur-2xl sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMenuMovil(true)} aria-label="Abrir menú" aria-expanded={menuMovil}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-slate-300 transition hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 md:hidden">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" /></svg>
            </button>
            <span aria-hidden="true" className="hidden h-1.5 w-1.5 rounded-full bg-violet-300 sm:block" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-slate-100">{pestanaActual?.nombre ?? 'Copiloto AulaActiva'}</p>
              <p className="hidden truncate text-[10px] text-slate-500 sm:block">{pestanaActual?.descripcion ?? 'Analítica y planificación del servicio educativo'}</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-[10px] text-slate-500">Corte · nov. 2026</span>
        </header>
        <main id="contenido-principal" className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-5 sm:px-6 sm:pt-7 lg:px-9 lg:pt-8">
          <a href="#contenido-principal" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-violet-700 focus:px-4 focus:py-2 focus:text-white">Saltar al contenido</a>
          {children}
        </main>
        <footer className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/[0.055] px-4 py-5 text-[10px] text-slate-600 sm:px-6 lg:px-9">
          <span>Copiloto AulaActiva · Grupo 5</span><span>Indicadores trazables al Colab del proyecto</span>
        </footer>
      </div>

      {menuMovil && <div className="fixed inset-0 z-40 md:hidden">
        <button type="button" aria-label="Cerrar menú" onClick={() => setMenuMovil(false)} className="absolute inset-0 bg-black/65 backdrop-blur-sm" />
        <aside className="app-sidebar relative flex h-full w-[min(19rem,86vw)] flex-col border-r border-white/10 shadow-[24px_0_80px_rgba(0,0,0,.55)]">
          <div className="flex h-[4.5rem] items-center justify-between gap-3 border-b border-white/[0.075] px-5">
            <Link href="/" onClick={() => setMenuMovil(false)} className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
              <span aria-hidden="true" className="orbe relative grid h-9 w-9 place-items-center rounded-full text-[11px] font-semibold text-white">A</span><span><span className="block text-[13px] font-semibold text-white">AulaActiva</span><span className="block text-[10px] text-slate-500">Copiloto de decisiones</span></span>
            </Link>
            <button type="button" onClick={() => setMenuMovil(false)} aria-label="Cerrar menú" className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">×</button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-5"><ContenidoMenu compacto={false} alNavegar={() => setMenuMovil(false)} /></div>
          <div className="border-t border-white/[0.075] px-5 py-4 text-[10px] text-slate-600">Grupo 5 · TECSUP 2026-II</div>
        </aside>
      </div>}
    </div>
  );
}
