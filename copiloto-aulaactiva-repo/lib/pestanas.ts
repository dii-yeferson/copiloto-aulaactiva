// Navegación pública del producto; conserva las rutas que consumen los análisis.
export const PESTANAS = [
  { ruta: '/', nombre: 'Resumen ejecutivo', descripcion: 'Indicadores clave y decisiones recomendadas', semana: 'S15', grupo: 'Inicio' },
  { ruta: '/suscriptores', nombre: 'Riesgo de renovación', descripcion: 'Prioridad de acompañamiento y valor en riesgo', semana: 'S09', grupo: 'Decisiones' },
  { ruta: '/demanda', nombre: 'Demanda de tutorías', descripcion: 'Pronóstico de solicitudes y capacidad requerida', semana: 'S10', grupo: 'Decisiones' },
  { ruta: '/plan', nombre: 'Planificación', descripcion: 'Distribución de sesiones y escenarios', semana: 'S11', grupo: 'Decisiones' },
  { ruta: '/control', nombre: 'Control del servicio', descripcion: 'Alertas y tiempos de primera respuesta', semana: 'S12', grupo: 'Operación y gobierno' },
  { ruta: '/gobierno', nombre: 'Gobierno y calidad', descripcion: 'Trazabilidad, calidad, sesgo y limitaciones', semana: 'S13', grupo: 'Operación y gobierno' },
  { ruta: '/pregunta', nombre: 'Asistente de datos', descripcion: 'Consulta el análisis con lenguaje natural', semana: 'S14', grupo: 'Asistente' },
];
