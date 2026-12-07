import { celda } from '@/lib/formato';

export function Encabezado({ titulo, pregunta, semana, imagen }: { titulo: string; pregunta: string; semana: string; imagen?: string }) {
  return (
    <header className="vidrio aparecer relative mb-5 overflow-hidden rounded-[1.55rem] px-5 py-6 sm:px-7 sm:py-7">
      {imagen && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={imagen} alt="" aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 object-cover object-right opacity-[0.1] [mask-image:linear-gradient(to_left,black,transparent)]" />
      )}
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full bg-violet-400/[0.09] blur-3xl" />
      <div className="relative max-w-4xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-violet-200/15 bg-violet-300/[0.08] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-violet-100 sm:text-[10px]">{semana}</span>
          <span className="text-[10px] text-slate-500 sm:text-[11px]">AulaActiva <span aria-hidden="true" className="px-1 text-slate-700">/</span> corte noviembre 2026</span>
        </div>
        <h1 className="mt-3 text-[1.65rem] font-medium leading-tight tracking-[-0.04em] text-white sm:text-3xl md:text-[2.15rem]">{titulo}</h1>
        <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-slate-300 sm:text-sm">{pregunta}</p>
      </div>
    </header>
  );
}

export function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <article className="vidrio group relative min-w-0 overflow-hidden rounded-2xl p-4 transition duration-200 hover:-translate-y-0.5 hover:border-violet-200/20 hover:bg-white/[0.055] sm:p-5">
      <span aria-hidden="true" className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-violet-200/25 to-transparent" />
      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500 sm:text-[10px]">{titulo}</p>
      <p className="mt-2 break-words text-[1.45rem] font-medium tracking-[-0.035em] text-white tabular-nums sm:text-[1.7rem]">{valor}</p>
      {nota && <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400 sm:text-xs">{nota}</p>}
    </article>
  );
}

export function Seccion({ titulo, children, defaultOpen = false }: { titulo: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="vidrio group mb-3 overflow-hidden rounded-[1.3rem] transition-colors open:border-white/[0.11]">
      <summary aria-label={`Mostrar u ocultar ${titulo}`} className="flex min-h-[3.65rem] cursor-pointer items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-white/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-300 sm:px-5">
        <span className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="h-4 w-[2px] shrink-0 rounded-full bg-gradient-to-b from-violet-300 to-fuchsia-400" />
          <span className="truncate text-[13px] font-semibold tracking-tight text-slate-100 sm:text-sm">{titulo}</span>
        </span>
        <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/[0.07] text-sm text-slate-500 transition group-open:rotate-45 group-open:border-violet-200/15 group-open:text-violet-100">+</span>
      </summary>
      <div className="border-t border-white/[0.065] px-4 pb-5 pt-4 sm:px-5 sm:pb-6">{children}</div>
    </details>
  );
}

export function Lectura({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-xl border border-violet-200/[0.11] bg-violet-300/[0.045] px-4 py-3.5 text-[12px] leading-relaxed text-slate-300 sm:text-[13px]">{children}</p>;
}

export function Supuesto({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 flex gap-2 text-[11px] leading-relaxed text-amber-100/75"><span aria-hidden="true" className="mt-[0.32rem] h-1.5 w-1.5 shrink-0 rounded-full bg-amber-200/70" /><span><b>Supuesto</b> · {children}</span></p>;
}

export function Tabla({ filas, columnas, max = 50 }: { filas: Record<string, unknown>[]; columnas?: string[]; max?: number }) {
  if (!filas?.length) return <p className="rounded-xl border border-dashed border-white/[0.08] px-4 py-5 text-center text-xs text-slate-500">No hay datos para mostrar.</p>;
  const cols = columnas ?? Object.keys(filas[0]);
  return (
    <div className="overflow-x-auto rounded-xl border border-white/[0.075] bg-black/[0.08]">
      <table className="min-w-full text-left text-[11px] sm:text-xs">
        <caption className="sr-only">Tabla de resultados del análisis de AulaActiva</caption>
        <thead className="bg-white/[0.035]">
          <tr className="border-b border-white/[0.09] text-[9px] uppercase tracking-[0.12em] text-violet-100/80 sm:text-[10px]">
            {cols.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-3 py-3 font-semibold">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.slice(0, max).map((fila, i) => (
            <tr key={i} className="border-b border-white/[0.045] transition last:border-0 hover:bg-white/[0.025]">
              {cols.map((c) => <td key={c} className="max-w-[28rem] px-3 py-3 align-top leading-relaxed text-slate-300">{celda(fila[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
