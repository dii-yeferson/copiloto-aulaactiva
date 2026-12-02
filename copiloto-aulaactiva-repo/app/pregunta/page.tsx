import a from '@/public/data/asistente.json';
import { Encabezado, Seccion, Tabla, Lectura } from '@/components/ui';
import Pregunta from '@/components/Pregunta';
import { pct } from '@/lib/formato';

export default function PaginaPregunta() {
  return (
    <div>
      <Encabezado semana="Semana 14 · Asistente analítico" titulo="Pregúntale a tus datos"
        pregunta="Preguntas de negocio convertidas en SQL de solo lectura, validado con sqlglot antes de ejecutarse." />
      <Seccion titulo="Consultar">
        <Pregunta />
      </Seccion>
      <Seccion titulo="Evaluación del asistente en el Colab (20 preguntas fijas)">
        <Tabla filas={a.res_tipo} />
        <Lectura>Acierto total {pct(a.resumen.tasa_acierto, 0)}; alucinaciones {a.resumen.respuestas_con_alucinacion}. Motor LLM: {a.resumen.llm}.</Lectura>
      </Seccion>
      <Seccion titulo="Documentos vigentes que puede citar">
        <Tabla filas={a.documentos.filter((x) => x.estado === 'vigente')} columnas={['doc_id', 'titulo', 'version', 'fecha_vigencia', 'texto']} />
      </Seccion>
    </div>
  );
}
