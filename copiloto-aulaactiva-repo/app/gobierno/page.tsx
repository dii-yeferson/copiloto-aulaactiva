import d from '@/public/data/gobierno.json';
import { Encabezado, Seccion, Tabla, Lectura } from '@/components/ui';
import { Barras } from '@/components/graficos';

const COLOR: Record<string, string> = { Cumple: 'bg-emerald-400/10 text-emerald-200', Parcial: 'bg-amber-100 text-amber-800', 'No evidenciado': 'bg-red-100 text-red-800', 'No aplica': 'bg-slate-100 text-slate-700' };

export default function Gobierno() {
  const g = d.gobierno;
  const shap = g.shap.map((s) => ({ variable: s.variable, impacto: s['mean|SHAP|'] }));
  const brechas = g.gap_report.slice(0, 8);
  return (
    <div>
      <Encabezado semana="Semana 13 · Gobierno de datos" titulo="¿Podemos usar estos datos y este modelo sin crear riesgos?"
        pregunta="Ficha de datos, linaje, calidad, auditoría por grupos, explicabilidad, checklist y hallazgos." />

      <Seccion titulo="Ficha y alcance de los datos" defaultOpen>
        <ul className="text-sm">
          <li><b>Fuente:</b> {d.meta.fuente}</li>
          <li><b>Versión de datos:</b> {d.meta.version_datos} · fecha de decisión {d.meta.fecha_decision}</li>
          <li><b>Finalidad:</b> priorizar el acompañamiento y planificar tutorías de noviembre 2026, con revisión humana.</li>
          <li><b>Limitaciones:</b> datos académicos de una sola empresa; el efecto del contacto es un supuesto; muestras pequeñas por grupo.</li>
        </ul>
        <Tabla filas={g.contrato} />
      </Seccion>

      <Seccion titulo="Trazabilidad del análisis">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          {['CSV del repositorio', 'DuckDB + 19 controles', 'Colab (modelos S9–S14)', 'paquete_app.json', 'esta web'].map((p, i, a) => (
            <span key={p} className="flex items-center gap-2"><span className="rounded bg-violet-500/10 px-2 py-1 text-violet-200">{p}</span>{i < a.length - 1 && '→'}</span>
          ))}
        </div>
        <Tabla filas={g.linaje} />
      </Seccion>

      <Seccion titulo="Calidad de datos">
        <Tabla filas={d.calidad} />
      </Seccion>

      <Seccion titulo="Controles de gobierno">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr className="border-b text-left text-slate-400"><th className="px-2 py-1">Control</th><th className="px-2 py-1">Estado</th><th className="px-2 py-1">Evidencia</th><th className="px-2 py-1">Base</th></tr></thead>
            <tbody>
              {g.checklist.map((c) => (
                <tr key={c.control} className="border-b border-white/5">
                  <td className="px-2 py-1">{c.control}</td>
                  <td className="px-2 py-1"><span className={`rounded px-2 py-0.5 text-xs ${COLOR[c.estado_final] ?? ''}`}>{c.estado_final}</span></td>
                  <td className="px-2 py-1">{c.evidencia}</td>
                  <td className="px-2 py-1 text-xs">{c.base_normativa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Seccion>

      <Seccion titulo="Hallazgos">
        <Tabla filas={g.hallazgos} />
      </Seccion>

      <Seccion titulo="Revisión de brechas por grupo">
        <Tabla filas={brechas} />
        <Lectura>
          El modelo casi no detecta a los suscriptores de referido ni a los Pro que no renuevan. Las muestras son pequeñas, así que se leen como señales para revisar,
          no como prueba de sesgo: la revisión humana debe mirar esos grupos aparte.
        </Lectura>
      </Seccion>

      <Seccion titulo="Explicabilidad (SHAP)">
        <Barras datos={shap} x="variable" series={[{ clave: 'impacto', nombre: 'impacto medio |SHAP|' }]} horizontal alto={420} />
        <Lectura>Pesan sobre todo el estudio reciente y las renovaciones previas. SHAP explica el modelo, no la causa del abandono.</Lectura>
      </Seccion>

      <Seccion titulo="Normas y supuestos">
        <Tabla filas={g.normas} />
        <p className="mt-3 text-sm font-medium">Supuestos del plan (tabla recursos)</p>
        <Tabla filas={d.supuestos} />
      </Seccion>
    </div>
  );
}
