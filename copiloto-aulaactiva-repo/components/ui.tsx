import { celda } from '@/lib/formato';

// Encabezado de cada pestaña: título, pregunta de negocio y semana del curso
export function Encabezado({ titulo, pregunta, semana }: { titulo: string; pregunta: string; semana: string }) {
  return (
    <header className="mb-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{semana}</p>
      <h1 className="text-2xl font-bold text-slate-900">{titulo}</h1>
      <p className="mt-1 text-slate-600">{pregunta}</p>
    </header>
  );
}

// Tarjeta de indicador
export function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs text-slate-500">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{valor}</p>
      {nota && <p className="mt-1 text-xs text-slate-500">{nota}</p>}
    </div>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold text-slate-900">{titulo}</h2>
      {children}
    </section>
  );
}

// Frase de interpretación bajo cada gráfico o tabla
export function Lectura({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 rounded bg-slate-50 p-3 text-sm text-slate-700">{children}</p>;
}

// Supuestos: siempre separados de los datos observados
export function Supuesto({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs italic text-amber-700">Supuesto: {children}</p>;
}

// Tabla simple a partir de una lista de registros
export function Tabla({ filas, columnas, max = 50 }: { filas: Record<string, unknown>[]; columnas?: string[]; max?: number }) {
  if (!filas?.length) return <p className="text-sm text-slate-500">Sin datos.</p>;
  const cols = columnas ?? Object.keys(filas[0]);
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-500">
            {cols.map((c) => (
              <th key={c} className="px-2 py-1 font-medium">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.slice(0, max).map((f, i) => (
            <tr key={i} className="border-b border-slate-100">
              {cols.map((c) => (
                <td key={c} className="px-2 py-1 align-top text-slate-800">{celda(f[c])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
