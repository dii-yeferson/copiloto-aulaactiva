import Link from 'next/link';
import inicio from '@/public/data/inicio.json';
import demanda from '@/public/data/demanda.json';
import control from '@/public/data/control.json';
import { Tarjeta, Seccion, Tabla } from '@/components/ui';
import { PESTANAS } from '@/lib/pestanas';
import { num, soles, pct } from '@/lib/formato';

export default function Inicio() {
  const c = inicio.cifras;
  const r = inicio.recomendacion;
  const gan = c.margen_tutorias_optimo - c.margen_tutorias_politica;
  const idiomas = control.resumen.find((x) => x.area === 'Idiomas y Comunicación');

  // Resumen para gerencia: plantilla con las cifras reales de cada pestaña (sin IA)
  const resumen = [
    `AulaActiva tiene ${num(c.suscriptores)} suscriptores; ${num(c.cartera_decision)} vencen en noviembre y ${num(c.cartera_con_consentimiento)} aceptan ser contactados.`,
    `El modelo de riesgo (${c.modelo}) ordena mejor que el azar (PR-AUC ${num(c.pr_auc_prueba, 2)} en prueba). Con un efecto supuesto de 0,02, conviene enviar ${num(c.mensajes_optimo)} mensajes y ninguna llamada.`,
    `Para noviembre se esperan ${num(c.demanda_4sem)} solicitudes de tutoría (${c.metodo_pronostico}, WAPE en prueba ${pct(c.wape_prueba)}), más que las 480 sesiones disponibles.`,
    `El plan óptimo programa ${num(c.sesiones_optimas['Datos y Analítica'])} / ${num(c.sesiones_optimas['Gestión y Liderazgo'])} / ${num(c.sesiones_optimas['Idiomas y Comunicación'])} sesiones (Datos / Gestión / Idiomas) y sube el margen de tutorías de ${soles(c.margen_tutorias_politica)} a ${soles(c.margen_tutorias_optimo)} (+${soles(gan)}).`,
    `Quedan ${num(c.sin_atender_optimo)} solicitudes sin atender (la política actual deja ${num(c.sin_atender_politica)}).`,
    idiomas ? `El tiempo de primera respuesta de Idiomas y Comunicación cambió desde ${idiomas.primera_senal}: es la prioridad operativa.` : '',
    'Recomendación: aplicar el plan con revisión humana de la lista y medir el efecto real con un piloto con grupo de control.',
  ].filter(Boolean);

  return (
    <div>
      {/* Portada: título grande y fino, esfera 3D flotante y accesos en píldora */}
      <section className="relative -mx-4 mb-12 overflow-hidden px-4 md:-mx-8 md:px-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/inicio.webp" alt="" aria-hidden="true"
          className="flotar pointer-events-none absolute right-0 top-0 h-full w-full object-cover opacity-40 md:-right-24 md:w-[70%] md:opacity-95 object-right mix-blend-screen [mask-image:radial-gradient(ellipse_at_70%_45%,black_35%,transparent_68%)]" />
        <div className="relative grid min-h-[440px] items-center py-10 md:min-h-[520px]">
          <div className="max-w-2xl">
            <span className="aparecer inline-block rounded-full border border-violet-300/30 bg-violet-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-violet-200">Semana 15 · Producto de datos · Grupo 5</span>
            <h1 className="aparecer-2 mt-6 text-6xl font-extralight leading-[0.95] tracking-tight text-white md:text-8xl">
              Copiloto<br />
              <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent">AulaActiva</span>
            </h1>
            <p className="aparecer-3 mt-6 max-w-lg text-lg font-light text-slate-300">¿Cómo va AulaActiva y qué hacemos en noviembre? Indicadores y resumen para gerencia, generados con las cifras del Colab.</p>
            <div className="aparecer-3 mt-8 flex flex-wrap gap-3">
              <Link href="/plan" className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-6 py-2.5 text-sm font-medium text-white shadow-[0_0_28px_rgba(167,139,250,0.55)] transition hover:scale-[1.03]">Ver el plan de noviembre</Link>
              <Link href="/pregunta" className="rounded-full border border-white/20 bg-white/5 px-6 py-2.5 text-sm text-slate-100 backdrop-blur transition hover:bg-white/10">Pregúntale a tus datos</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tarjeta titulo="Suscriptores" valor={num(c.suscriptores)} nota={`${num(c.cartera_con_consentimiento)} contactables en noviembre`} />
        <Tarjeta titulo="Demanda de tutorías (4 semanas)" valor={num(c.demanda_4sem)} nota="solicitudes; tope 480 sesiones" />
        <Tarjeta titulo="Margen de tutorías (óptimo)" valor={soles(c.margen_tutorias_optimo)} nota={`política actual ${soles(c.margen_tutorias_politica)}`} />
        <Tarjeta titulo="Mensajes de acompañamiento" valor={num(c.mensajes_optimo)} nota={`umbral de riesgo ${num(c.umbral, 2)}`} />
      </div>

      <Seccion titulo="Resumen para gerencia">
        <ul className="list-disc space-y-1 pl-5 text-slate-100">
          {resumen.map((l) => <li key={l}>{l}</li>)}
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          Datos versión {inicio.meta.version_datos} · fecha de decisión {inicio.meta.fecha_decision} · generado {inicio.meta.generado}.
          Retención (6 meses) y tutorías (4 semanas) se reportan por separado y no se suman.
        </p>
      </Seccion>

      <Seccion titulo="Recomendación">
        <p className="mb-2"><b>Decisión.</b> {r.decision}</p>
        <p className="mb-2"><b>Beneficio.</b> {r.beneficio}</p>
        <p className="mb-2"><b>Sensibilidad.</b> {r.sensibilidad}</p>
        <p className="mb-1 font-semibold">Riesgos</p>
        <ul className="mb-3 list-disc pl-5 text-sm">{r.riesgos.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="mb-1 font-semibold">Hoja de ruta</p>
        <Tabla filas={r.hoja_ruta} />
        <p className="mt-3 text-sm"><b>Detener si:</b> {r.detener_si}</p>
      </Seccion>

      <Seccion titulo="Accesos directos">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {PESTANAS.slice(1).map((p) => (
            <Link key={p.ruta} href={p.ruta} className="rounded-full border border-white/10 p-3 text-sm hover:bg-white/5">
              {p.nombre} <span className="text-xs text-slate-400">({p.semana})</span>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">Rango del pronóstico p10–p90: {pct(demanda.rango.p10)} a +{pct(demanda.rango.p90)}.</p>
      </Seccion>
    </div>
  );
}
