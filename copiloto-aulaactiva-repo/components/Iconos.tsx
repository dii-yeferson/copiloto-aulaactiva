// Iconos SVG propios del Copiloto (trazo de 1,8 px, 24 × 24)
const TRAZOS: Record<string, React.ReactNode> = {
  resumen: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
  riesgo: <><path d="M4 19h16" /><path d="M6.5 16V11M11 16V7M15.5 16v-5M20 16V5" /></>,
  suscriptor: <><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></>,
  asistente: <><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" /><path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" /></>,
  plan: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3M8 17h6" /></>,
  control: <><path d="M3 12h4l2.5-6 4 12 2.5-6H21" /></>,
  demanda: <><path d="M4 18l5-6 4 3 7-9" /><path d="M15 6h5v5" /></>,
  gobierno: <><path d="M12 3l8 3v5.5c0 4.6-3.4 8.3-8 9.5-4.6-1.2-8-4.9-8-9.5V6z" /><path d="M8.8 12l2.2 2.2 4.4-4.4" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  cerrar: <><path d="M6 6l12 12M18 6L6 18" /></>,
  buscar: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  chevron: <><path d="M6 9l6 6 6-6" /></>,
  plegar: <><path d="M15 6l-6 6 6 6" /><path d="M20 5v14" /></>,
  desplegar: <><path d="M9 6l6 6-6 6" /><path d="M4 5v14" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.6v.2" /></>,
  historial: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5M12 8v4.5l3 2" /></>,
  descargar: <><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></>,
  borrar: <><path d="M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7" /></>,
  microfono: <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  enviar: <><path d="M12 19V5M6 11l6-6 6 6" /></>,
  nuevo: <><path d="M12 5v14M5 12h14" /></>,
  altavoz: <><path d="M4 10v4h3.5L12 18V6L7.5 10z" /><path d="M15.5 9a4 4 0 0 1 0 6" /></>,
  flecha: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
};

export type NombreIconoSvg = keyof typeof TRAZOS;

export function Icono({ nombre, className = 'h-5 w-5' }: { nombre: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[nombre] ?? TRAZOS.info}
    </svg>
  );
}

// Logo del agente: esfera violeta con destello dorado
export function LogoAgente({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={'relative grid shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_32%_28%,#f5f3ff_0%,#c4b5fd_18%,#8b5cf6_45%,#3b0764_90%)] shadow-[0_0_18px_rgba(139,92,246,0.55)] ' + className}>
      <svg viewBox="0 0 24 24" className="h-1/2 w-1/2 text-white" fill="currentColor"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" /></svg>
    </span>
  );
}
