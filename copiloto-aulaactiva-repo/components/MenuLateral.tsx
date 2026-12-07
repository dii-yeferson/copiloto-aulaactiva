'use client';
import { motion } from 'framer-motion';
import { Icono } from '@/components/Iconos';
import { GRUPOS, VISTAS, type VistaId } from '@/lib/vistas';

export default function MenuLateral({ activa, onElegir, plegado, onPlegar, contadores, enCajon = false, onCerrar }: {
  activa: VistaId; onElegir: (v: VistaId) => void; plegado: boolean; onPlegar: () => void;
  contadores: Partial<Record<VistaId, string | number>>; enCajon?: boolean; onCerrar?: () => void;
}) {
  const corto = plegado && !enCajon;
  return (
    <nav aria-label="Menú principal" className={'vidrio flex flex-col overflow-hidden ' + (enCajon ? 'h-full w-[300px] !rounded-l-none !bg-[#120d1d]/95' : 'sticky top-3 h-[calc(100vh-24px)] transition-[width] duration-300 ' + (corto ? 'w-[84px]' : 'w-[290px]'))}>
      <div className={'flex items-center gap-3 px-4 pb-3 pt-5 ' + (corto ? 'justify-center' : '')}>
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-acento-claro via-acento to-[#3b0764] text-sm font-bold text-white shadow-[0_6px_24px_rgba(139,92,246,0.45)]">A</span>
        {!corto && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-white">Copiloto AulaActiva</p>
            <p className="truncate text-xs text-white/45">Retención y tutorías · Grupo 5</p>
          </div>
        )}
        {enCajon && (
          <button type="button" onClick={onCerrar} aria-label="Cerrar menú" className="grid h-9 w-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"><Icono nombre="cerrar" className="h-5 w-5" /></button>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {GRUPOS.map((g) => (
          <div key={g}>
            {!corto ? <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/35">{g}</p> : <div className="mx-auto mb-2 h-px w-8 bg-white/10" />}
            <ul className="space-y-0.5">
              {VISTAS.filter((v) => v.grupo === g).map((v) => {
                const esActiva = v.id === activa;
                const contador = contadores[v.id];
                return (
                  <li key={v.id}>
                    <button type="button" onClick={() => onElegir(v.id)} aria-current={esActiva ? 'page' : undefined} aria-label={corto ? v.titulo : undefined} title={corto ? v.titulo : undefined}
                      className={'relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ' + (esActiva ? 'bg-white/[0.12] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white') + (corto ? ' justify-center' : '')}>
                      {esActiva && <motion.span layoutId="menu-activo" className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full bg-acento" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                      <Icono nombre={v.icono} className="h-5 w-5 shrink-0" />
                      {!corto && (
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{v.titulo}</span>
                          <span className="block truncate text-[11px] text-white/40">{v.descripcion}</span>
                        </span>
                      )}
                      {!corto && contador !== undefined && contador !== '' && (
                        <span className={'tabular shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ' + (typeof contador === 'number' ? 'bg-acento text-white' : 'bg-white/10 text-white/70')}>{contador}</span>
                      )}
                      {corto && typeof contador === 'number' && contador > 0 && <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-acento" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {!enCajon && (
        <div className="border-t border-white/[0.08] p-3">
          <button type="button" onClick={onPlegar} aria-label={corto ? 'Desplegar menú' : 'Plegar menú'} className={'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-white/55 transition hover:bg-white/[0.06] hover:text-white ' + (corto ? 'justify-center' : '')}>
            <Icono nombre={corto ? 'desplegar' : 'plegar'} className="h-5 w-5" />{!corto && 'Plegar menú'}
          </button>
        </div>
      )}
    </nav>
  );
}
