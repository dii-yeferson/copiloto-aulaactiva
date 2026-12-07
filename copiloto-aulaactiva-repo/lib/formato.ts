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
export const COLORES = ['#a78bfa', '#fbbf24', '#f0abfc', '#34d399', '#fb7185', '#94a3b8'];

// Niveles de riesgo: alto desde el umbral del Colab (0,17); medio desde la tasa base de no renovación (0,10)
export const UMBRAL = 0.17;
export const TASA_BASE = 0.1;
export type Nivel = 'bajo' | 'medio' | 'alto';
export const nivelDe = (p: number): Nivel => (p >= UMBRAL ? 'alto' : p >= TASA_BASE ? 'medio' : 'bajo');
export const COLOR_NIVEL: Record<Nivel, string> = { bajo: '#34d399', medio: '#fbbf24', alto: '#fb7185' };
export const NOMBRE_NIVEL: Record<Nivel, string> = { bajo: 'Bajo', medio: 'Medio', alto: 'Alto' };
