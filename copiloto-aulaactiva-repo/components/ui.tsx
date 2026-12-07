import { celda } from '@/lib/formato';

// Tarjeta KPI dentro de un panel
export function Tarjeta({ titulo, valor, nota, tono }: { titulo: string; valor: string; nota?: string; tono?: 'bajo' | 'medio' | 'alto' | 'acento' }) {
  const color = tono ? { bajo: 'text-bajo', medio: 'text-medio', alto: 'text-alto', acento: 'text-acento-claro' }[tono] : 'text-white';
  return (
    <div className="vidrio-suave min-w-0 p-4">
      <p className="titulo-panel truncate">{titulo}</p>
      <p className={'tabular mt-2 truncate text-2xl font-semibold tracking-tight ' + color}>{valor}</p>
      {nota && <p className="mt-1 text-xs leading-relaxed text-white/45">{nota}</p>}
    </div>
  );
}

// Fila de KPI que se ajusta sola al ancho
export function FilaKpi({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,135px),1fr))]">{children}</div>;
}

export function Lectura({ children }: { children: React.ReactNode }) {
  return <p className="vidrio-suave mt-4 p-4 text-sm leading-relaxed text-white/75">{children}</p>;
}

export function Supuesto({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs leading-relaxed text-medio/90">Supuesto: {children}</p>;
}

// Selector en píldora
export function Selector({ valor, opciones, onCambio, etiqueta }: { valor: string; opciones: readonly string[]; onCambio: (v: string) => void; etiqueta: string }) {
  return (
    <select aria-label={etiqueta} value={valor} onChange={(e) => onCambio(e.target.value)} className="rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-sm text-white outline-none transition hover:bg-white/10">
      {opciones.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}

// Grupo de botones segmentados (Todo / 1 año / ...)
export function Segmentado<T extends string>({ valor, opciones, onCambio }: { valor: T; opciones: { id: T; nombre: string }[]; onCambio: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-white/[0.06] p-0.5">
      {opciones.map((o) => (
        <button key={o.id} type="button" onClick={(e) => { e.stopPropagation(); onCambio(o.id); }} aria-pressed={valor === o.id}
          className={'rounded-full px-3 py-1 text-xs transition ' + (valor === o.id ? 'bg-white text-black' : 'text-white/55 hover:text-white')}>{o.nombre}</button>
      ))}
    </div>
  );
}

export function Tabla({ filas, columnas, max = 50 }: { filas: Record<string, unknown>[]; columnas?: string[]; max?: number }) {
  if (!filas?.length) return <p className="text-sm text-white/45">Sin datos.</p>;
  const cols = columnas ?? Object.keys(filas[0]);
  return (
    <div className="vidrio-suave overflow-x-auto">
      <table className="tabular min-w-full text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left">
            {cols.map((c) => <th key={c} scope="col" className="titulo-panel whitespace-nowrap px-3 py-2.5 !text-[0.7rem]">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.slice(0, max).map((f, i) => (
            <tr key={i} className="border-b border-white/[0.06] transition last:border-0 hover:bg-white/[0.04]">
              {cols.map((c) => <td key={c} className="px-3 py-2.5 align-top text-white/80">{celda(f[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
