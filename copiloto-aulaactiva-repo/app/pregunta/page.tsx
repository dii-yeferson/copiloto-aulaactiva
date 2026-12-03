import a from '@/public/data/asistente.json';
import { Encabezado, Seccion, Tabla, Lectura } from '@/components/ui';
import Pregunta from '@/components/Pregunta';
import { pct } from '@/lib/formato';

export default function PaginaPregunta() {
  return (
    <div>
      <Encabezado semana="Semana 14 · Asistente analítico" titulo="Pregúntale a tus datos"
        pregunta="Explora indicadores y políticas vigentes escribiendo o dictando una pregunta. Cada consulta se valida antes de leer los datos." />
      <Seccion titulo="Consultar">
        <Pregunta />
      </Seccion>
      <Seccion titulo="Evaluación del asistente en el Colab (20 preguntas fijas)">
        <details className="rounded-2xl border border-white/10 bg-white/[0.02]">
          <summary className="cursor-pointer px-4 py-3 text-sm text-slate-300 transition hover:text-white">Ver resultados de evaluación</summary>
          <div className="space-y-3 border-t border-white/10 p-4">
            <Tabla filas={a.res_tipo} />
            <Lectura>Acierto total {pct(a.resumen.tasa_acierto, 0)}; alucinaciones {a.resumen.respuestas_con_alucinacion}. Motor evaluado en el Colab: {a.resumen.llm}.</Lectura>
          </div>
        </details>
      </Seccion>
      <Seccion titulo="Documentos vigentes que puede citar">
        <details className="rounded-2xl border border-white/10 bg-white/[0.02]">
          <summary className="cursor-pointer px-4 py-3 text-sm text-slate-300 transition hover:text-white">Mostrar documentos y políticas vigentes</summary>
          <div className="border-t border-white/10 p-4">
            <Tabla filas={a.documentos.filter((x) => x.estado === 'vigente')} columnas={['doc_id', 'titulo', 'version', 'fecha_vigencia', 'texto']} />
          </div>
        </details>
      </Seccion>
    </div>
  );
}
