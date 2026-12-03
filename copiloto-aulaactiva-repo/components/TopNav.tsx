'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PESTANAS } from '@/lib/pestanas';

// Nombres cortos para que las siete pestañas entren en la barra
const CORTO: Record<string, string> = { '/': 'Inicio', '/suscriptores': 'Riesgo', '/demanda': 'Demanda', '/plan': 'Plan', '/control': 'Control', '/gobierno': 'Gobierno', '/pregunta': 'Pregúntale' };

// Navegación superior con botones en forma de píldora (reemplaza la barra lateral)
export default function TopNav() {
  const ruta = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07040d]/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 md:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="h-7 w-7 rounded-full bg-[radial-gradient(circle_at_30%_30%,#f5d0fe,#8b5cf6_45%,#3b0764_75%)] shadow-[0_0_18px_rgba(167,139,250,0.7)]" />
          <span className="text-sm font-semibold tracking-wide">Copiloto <span className="font-light text-violet-300">AulaActiva</span></span>
        </Link>
        <nav className="flex flex-1 justify-start gap-1 md:justify-center overflow-x-auto py-1 [scrollbar-width:none]">
          {PESTANAS.map((p) => {
            const activa = ruta === p.ruta;
            return (
              <Link key={p.ruta} href={p.ruta}
                className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs transition ${activa
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-[0_0_20px_rgba(167,139,250,0.5)]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}>
                <span title={p.nombre}>{CORTO[p.ruta] ?? p.nombre}</span> <span className={activa ? 'text-violet-100' : 'text-slate-500'}>{p.semana}</span>
              </Link>
            );
          })}
        </nav>
        <span className="hidden shrink-0 rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300 lg:inline">Grupo 5 · Nov 2026</span>
      </div>
    </header>
  );
}
