import { celda } from '@/lib/formato';

// Encabezado de cada pestaña: banner oscuro con título grande, pregunta de negocio y semana del curso.
// Con `imagen` se usa la ilustración de la pestaña; sin ella, una esfera 3D hecha con CSS.
export function Encabezado({ titulo, pregunta, semana, imagen }: { titulo: string; pregunta: string; semana: string; imagen?: string }) {
  return (
    <header className="aparecer relative mb-10 overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b0614]">
      {imagen ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={imagen} alt="" aria-hidden="true" className="flotar absolute inset-0 h-full w-full object-cover object-right opacity-90" />
      ) : (
        <div aria-hidden="true" className="orbe flotar-suave absolute -right-10 top-1/2 h-56 w-56 -translate-y-1/2 md:right-16 md:h-64 md:w-64" />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b0614] via-[#0b0614]/85 to-transparent" />
      <div className="relative px-6 py-12 md:w-3/5 md:px-12 md:py-16">
        <span className="aparecer inline-block rounded-full border border-violet-300/30 bg-violet-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-violet-200">{semana}</span>
        <h1 className="aparecer-2 mt-4 text-3xl font-extralight leading-tight tracking-tight text-white md:text-5xl">{titulo}</h1>
        <p className="aparecer-3 mt-4 max-w-xl text-base font-light text-slate-300">{pregunta}</p>
      </div>
    </header>
  );
}

// Tarjeta de indicador (vidrio esmerilado)
export function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="tarjeta vidrio rounded-3xl p-5 transition duration-300 hover:-translate-y-1 hover:border-violet-300/30">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{titulo}</p>
      <p className="mt-2 text-3xl font-light tracking-tight text-white">{valor}</p>
      {nota && <p className="mt-1 text-xs text-slate-400">{nota}</p>}
    </div>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="vidrio mb-8 rounded-3xl p-6 md:p-7">
      <h2 className="mb-4 flex items-center gap-3 text-xl font-light tracking-tight text-white">
        <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.9)]" />{titulo}
      </h2>
      {children}
    </section>
  );
}

// Frase de interpretación bajo cada gráfico o tabla
export function Lectura({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-2xl border-l-2 border-violet-400 bg-violet-500/10 p-4 text-sm text-slate-200">{children}</p>;
}

// Supuestos: siempre separados de los datos observados
export function Supuesto({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs italic text-amber-300">Supuesto: {children}</p>;
}

// Tabla simple a partir de una lista de registros
export function Tabla({ filas, columnas, max = 50 }: { filas: Record<string, unknown>[]; columnas?: string[]; max?: number }) {
  if (!filas?.length) return <p className="text-sm text-slate-400">Sin datos.</p>;
  const cols = columnas ?? Object.keys(filas[0]);
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-white/15 text-left text-[11px] uppercase tracking-wider text-violet-200">
            {cols.map((c) => (
              <th key={c} className="px-3 py-2 font-medium">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.slice(0, max).map((f, i) => (
            <tr key={i} className="border-b border-white/5 transition hover:bg-white/5">
              {cols.map((c) => (
                <td key={c} className="px-3 py-2 align-top text-slate-100">{celda(f[c])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
