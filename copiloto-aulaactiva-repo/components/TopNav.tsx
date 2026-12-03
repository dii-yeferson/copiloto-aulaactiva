'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PESTANAS } from '@/lib/pestanas';

const CORTO: Record<string, string> = {
  '/': 'Inicio', '/suscriptores': 'Clientes', '/demanda': 'Demanda', '/plan': 'Plan',
  '/control': 'Control', '/gobierno': 'Gobierno', '/pregunta': 'Asistente',
};

export default function TopNav() {
  const ruta = usePathname();
  const administracion = ruta.startsWith('/admin');

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090711]/80 backdrop-blur-2xl supports-[backdrop-filter]:bg-[#090711]/65">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-4 md:px-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
            <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-xl border border-violet-200/20 bg-gradient-to-br from-violet-200/80 via-violet-500 to-indigo-900 text-xs font-semibold text-white shadow-[0_4px_24px_rgba(139,92,246,0.3)]">A</span>
            <span className="text-sm font-semibold tracking-tight text-white">AulaActiva <span className="font-normal text-slate-400">Copiloto</span></span>
          </Link>
          <span className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1 text-[10px] text-slate-400 sm:text-xs md:hidden">Corte nov. 2026</span>
        </div>

        {administracion ? (
          <div className="flex justify-end md:ml-auto">
            <Link href="/" className="rounded-full border border-white/10 px-3 py-2 text-xs text-slate-300 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">Volver al aplicativo</Link>
          </div>
        ) : (
          <>
            <nav aria-label="Secciones del aplicativo" className="flex flex-wrap items-center gap-1 border-t border-white/[0.07] pt-2 md:ml-auto md:flex-1 md:justify-center md:border-0 md:pt-0">
              {PESTANAS.map((p) => {
                const activa = ruta === p.ruta;
                return (
                  <Link key={p.ruta} href={p.ruta} aria-current={activa ? 'page' : undefined}
                    className={'rounded-full px-2.5 py-2 text-[11px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 sm:px-3 sm:text-xs ' + (activa
                      ? 'border border-violet-300/20 bg-violet-300/[0.12] text-violet-100'
                      : 'border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.045] hover:text-white')}>
                    {CORTO[p.ruta] ?? p.nombre}
                  </Link>
                );
              })}
            </nav>
            <span className="hidden shrink-0 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-[11px] text-slate-400 md:inline">Grupo 5 · 2026-II</span>
          </>
        )}
      </div>
    </header>
  );
}
