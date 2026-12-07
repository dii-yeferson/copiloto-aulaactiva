// Vistas del Copiloto: la vista activa vive en el hash de la URL (#resumen, #riesgo, ...)
export type VistaId = 'resumen' | 'riesgo' | 'suscriptor' | 'asistente' | 'plan' | 'control' | 'demanda' | 'gobierno';
export type NombreIcono = 'resumen' | 'riesgo' | 'suscriptor' | 'asistente' | 'plan' | 'control' | 'demanda' | 'gobierno';

export type Vista = { id: VistaId; titulo: string; descripcion: string; grupo: string; icono: NombreIcono };

export const VISTAS: Vista[] = [
  { id: 'resumen', titulo: 'Resumen', descripcion: 'Indicadores y decisión de noviembre', grupo: 'Análisis', icono: 'resumen' },
  { id: 'riesgo', titulo: 'Suscriptores en riesgo', descripcion: 'Cartera ordenada por probabilidad', grupo: 'Análisis', icono: 'riesgo' },
  { id: 'suscriptor', titulo: 'Ficha del suscriptor', descripcion: 'Detalle, razones y simulador', grupo: 'Análisis', icono: 'suscriptor' },
  { id: 'asistente', titulo: 'Asistente de datos', descripcion: 'Preguntas en lenguaje natural', grupo: 'Asistente', icono: 'asistente' },
  { id: 'plan', titulo: 'Plan de noviembre', descripcion: 'Tutorías y mensajes con PuLP', grupo: 'Asistente', icono: 'plan' },
  { id: 'control', titulo: 'Control del servicio', descripcion: 'Alertas y cartas de control', grupo: 'Asistente', icono: 'control' },
  { id: 'demanda', titulo: 'Demanda de tutorías', descripcion: 'Pronóstico por área', grupo: 'Modelo', icono: 'demanda' },
  { id: 'gobierno', titulo: 'Gobierno y calidad', descripcion: 'Ficha, auditoría y SHAP', grupo: 'Modelo', icono: 'gobierno' },
];

export const GRUPOS = ['Análisis', 'Asistente', 'Modelo'];

export const esVista = (v: string): v is VistaId => VISTAS.some((x) => x.id === v);
