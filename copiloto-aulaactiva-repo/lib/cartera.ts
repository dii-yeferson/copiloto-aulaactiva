import datos from '@/public/data/suscriptores.json';
import { UMBRAL } from '@/lib/formato';

// Cartera de noviembre del Colab, ordenada de mayor a menor probabilidad de no renovar
export type Suscriptor = (typeof datos.cartera)[number];
export const CARTERA: Suscriptor[] = [...datos.cartera].sort((a, b) => b.p_churn - a.p_churn);
export const SOBRE_UMBRAL = CARTERA.filter((s) => s.p_churn >= UMBRAL);

// Búsqueda por ID, región, área, segmento o canal
export const coincide = (s: Suscriptor, texto: string) => {
  const t = texto.trim().toLowerCase();
  if (!t) return true;
  return [s.id_cliente, s.region, s.area_principal, s.segmento, s.canal, s.segmento_rfm].some((v) => v.toLowerCase().includes(t));
};

// "renov_hist (↓ riesgo); ses_30 (↓ riesgo)" → [{ variable, sube }]
export const razonesDe = (s: Suscriptor) =>
  s.razones.split(';').map((r) => r.trim()).filter(Boolean).map((r) => ({ variable: r.replace(/\s*\(.*\)$/, ''), sube: r.includes('↑') }));

// Áreas principales tal como vienen en la cartera (incluye 'sin sesiones')
export const AREAS_CARTERA = Array.from(new Set(CARTERA.map((s) => s.area_principal))).sort();
