import { celda } from '@/lib/formato';

export function Encabezado({ titulo, pregunta, semana, imagen }: { titulo: string; pregunta: string; semana: string; imagen?: string }) {
  return (
    <header className="vidrio aparecer relative mb-6 overflow-hidden rounded-[1.6rem] px-5 py-6 sm:px-7 sm:py-7">
      {imagen && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={imagen} alt="" aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 object-cover object-right opacity-[0.12] [mask-image:linear-gradient(to_left,black,transparent)]" />
      )}
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full bg-violet-400/[0.08] blur-3xl" />
      <div className="relative max-w-4xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-violet-200/15 bg-violet-300/[0.08] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-violet-100 sm:text-[11px]">{semana}</span>
          <span className="text-[10px] text-slate-500 sm:text-[11px]">AulaActiva · corte noviembre 2026</span>
        </div>
        <h1 className="mt-3 text-[1.65rem] font-medium leading-tight tracking-[-0.035em] text-white sm:text-3xl md:text-[2.15rem]">{titulo}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">{pregunta}</p>
      </div>
    </header>
  );
}

export function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="vidrio group min-w-0 rounded-2xl p-4 transition duration-200 hover:border-violet-200/20 hover:bg-white/[0.055] sm:p-5">
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400 sm:text-[11px]">{titulo}</p>
      <p className="mt-2 text-2xl font-medium tracking-tight text-white sm:text-[1.75rem]">{valor}</p>
      {nota && <p className="mt-1 text-xs leading-relaxed text-slate-400">{nota}</p>}
    </div>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="vidrio mb-5 rounded-[1.4rem] p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-base font-semibold tracking-tight text-white sm:text-lg">
        <span aria-hidden="true" className="h-4 w-1 rounded-full bg-gradient-to-b from-violet-300 to-fuchsia-400" />{titulo}
      </h2>
      {children}
    </section>
  );
}

export function Lectura({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-xl border border-violet-200/10 bg-violet-300/[0.055] p-4 text-sm leading-relaxed text-slate-200">{children}</p>;
}

export function Supuesto({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs leading-relaxed text-amber-200">Supuesto: {children}</p>;
}

export function Tabla({ filas, columnas, max = 50 }: { filas: Record<string, unknown>[]; columnas?: string[]; max?: number }) {
  if (!filas?.length) return <p className="text-sm text-slate-400">Sin datos.</p>;
  const cols = columnas ?? Object.keys(filas[0]);
  return (
    <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
      <table className="min-w-full text-sm">
        <thead className="bg-white/[0.035]">
          <tr className="border-b border-white/10 text-left text-[10px] uppercase tracking-[0.12em] text-violet-100 sm:text-[11px]">
            {cols.map((c) => <th key={c} scope="col" className="px-3 py-2.5 font-medium">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.slice(0, max).map((f, i) => (
            <tr key={i} className="border-b border-white/[0.055] transition last:border-0 hover:bg-white/[0.035]">
              {cols.map((c) => <td key={c} className="px-3 py-2.5 align-top text-slate-200">{celda(f[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
