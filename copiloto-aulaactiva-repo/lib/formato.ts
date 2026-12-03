// Formatos en español (Perú) para cifras, soles y porcentajes
export const num = (v: number | null | undefined, d = 0) =>
  v === null || v === undefined || Number.isNaN(v)
    ? '—'
    : v.toLocaleString('es-PE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const soles = (v: number | null | undefined, d = 0) => (v === null || v === undefined ? '—' : `S/ ${num(v, d)}`);
export const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? '—' : `${num(v * 100, d)} %`);

// Muestra cualquier valor de una tabla: números con decimales razonables, booleanos como Sí/No
export const celda = (v: unknown): string => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'number') return Number.isInteger(v) ? num(v) : num(v, Math.abs(v) < 1 ? 3 : 1);
  return String(v);
};

export const AREAS = ['Datos y Analítica', 'Gestión y Liderazgo', 'Idiomas y Comunicación'] as const;
export const COLORES = ['#a78bfa', '#fbbf24', '#38bdf8', '#f472b6', '#34d399', '#94a3b8'];
