'use client';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icono } from '@/components/Iconos';

// Panel colapsable: cabecera con título, subtítulo, ayuda y acciones; al hacer clic se pliega
export default function Seccion({ titulo, subtitulo, ayuda, acciones, children, abierta = true, className = '' }: {
  titulo: string; subtitulo?: string; ayuda?: string; acciones?: React.ReactNode; children: React.ReactNode; abierta?: boolean; className?: string;
}) {
  const [abierto, setAbierto] = useState(abierta);
  return (
    <section className={'vidrio min-w-0 overflow-hidden ' + className}>
      <header className="flex items-center gap-3 px-5 py-3.5">
        <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <motion.span animate={{ rotate: abierto ? 0 : -90 }} transition={{ duration: 0.18 }} className="text-white/45">
            <Icono nombre="chevron" className="h-4 w-4" />
          </motion.span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold tracking-tight text-white">{titulo}</span>
            {subtitulo && <span className="block truncate text-xs text-white/45">{subtitulo}</span>}
          </span>
        </button>
        {ayuda && (
          <span className="group relative shrink-0">
            <span tabIndex={0} aria-label={ayuda} className="grid h-7 w-7 place-items-center rounded-full text-white/35 transition hover:bg-white/10 hover:text-white"><Icono nombre="info" className="h-4 w-4" /></span>
            <span role="tooltip" className="pointer-events-none absolute right-0 top-9 z-20 w-64 rounded-2xl border border-white/10 bg-[#15101f]/95 p-3 text-xs leading-relaxed text-white/75 opacity-0 shadow-xl transition group-hover:opacity-100 group-focus-within:opacity-100">{ayuda}</span>
          </span>
        )}
        {acciones && <div className="flex shrink-0 items-center gap-2">{acciones}</div>}
      </header>
      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="px-5 pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
