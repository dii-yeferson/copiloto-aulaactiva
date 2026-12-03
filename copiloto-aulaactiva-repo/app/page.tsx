import Link from 'next/link';
import inicio from '@/public/data/inicio.json';
import demanda from '@/public/data/demanda.json';
import control from '@/public/data/control.json';
import { Tarjeta, Tabla } from '@/components/ui';
import { PESTANAS } from '@/lib/pestanas';
import { num, soles, pct } from '@/lib/formato';

export default function Inicio() {
  const c = inicio.cifras;
  const r = inicio.recomendacion;
  const gan = c.margen_tutorias_optimo - c.margen_tutorias_politica;
  const idiomas = control.resumen.find((x) => x.area === 'Idiomas y Comunicación');

  return (
    <div className="space-y-5">
      <header className="vidrio relative overflow-hidden rounded-[1.7rem] px-5 py-6 sm:px-8 sm:py-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-violet-500/[0.09] blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-violet-200/15 bg-violet-300/[0.08] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-violet-100">Producto de datos · Grupo 5</span>
              <span className="text-[11px] text-slate-500">Corte de noviembre de 2026</span>
            </div>
            <h1 className="mt-4 text-3xl font-medium tracking-[-0.04em] text-white sm:text-4xl">Copiloto AulaActiva</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">Una vista ejecutiva para priorizar el acompañamiento y planificar la capacidad de tutorías, con cifras trazables al Colab.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link href="/plan" className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_28px_-12px_rgba(168,85,247,0.7)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200">Ver plan</Link>
            <Link href="/pregunta" className="rounded-full border border-white/10 bg-white/[0.045] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200">Abrir asistente</Link>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Tarjeta titulo="Suscriptores" valor={num(c.suscriptores)} nota={`${num(c.cartera_con_consentimiento)} con consentimiento de contacto`} />
        <Tarjeta titulo="Demanda · 4 semanas" valor={num(c.demanda_4sem)} nota="609 solicitudes estimadas · 480 sesiones disponibles" />
        <Tarjeta titulo="Margen de tutorías" valor={soles(c.margen_tutorias_optimo)} nota={`${soles(gan)} sobre la política actual ajustada`} />
        <Tarjeta titulo="Acompañamiento" valor={num(c.mensajes_optimo)} nota="Mensajes seleccionados para revisión humana" />
      </div>

      <section className="vidrio rounded-[1.5rem] p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-violet-200">Decisión propuesta · noviembre</p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">Asignar las tutorías según demanda y capacidad</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">La proyección estima {num(c.demanda_4sem)} solicitudes para cuatro semanas. El plan reserva {num(c.sesiones_optimas['Datos y Analítica'] + c.sesiones_optimas['Gestión y Liderazgo'] + c.sesiones_optimas['Idiomas y Comunicación'])} sesiones (240 horas) y deja {num(c.sin_atender_optimo)} solicitudes sin atender.</p>
            <p className="mt-3 text-xs leading-relaxed text-amber-100/90">El envío de {num(c.mensajes_optimo)} mensajes usa un efecto supuesto de {num(0.02, 2)}; necesita revisión humana y un piloto con grupo de control.</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(c.sesiones_optimas).map(([area, sesiones]) => (
              <div key={area} className="rounded-2xl border border-white/[0.08] bg-black/15 p-3 sm:p-4">
                <p className="text-[10px] leading-relaxed text-slate-400">{area}</p>
                <p className="mt-2 text-xl font-semibold text-white">{num(sesiones)}</p>
                <p className="text-[10px] text-slate-500">sesiones</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs">
          <span className="text-slate-400">Presupuesto: S/ 11,740 de S/ 12,000 · 129 solicitudes pendientes</span>
          <Link href="/plan" className="font-medium text-violet-200 hover:text-white">Revisar supuestos y escenarios <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <Link href="/demanda" className="vidrio group rounded-2xl p-5 transition hover:border-violet-200/20 hover:bg-white/[0.05]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Pronóstico</p>
          <h2 className="mt-2 text-base font-semibold text-white">Demanda y capacidad</h2>
          <p className="mt-1 text-sm text-slate-400">WAPE de prueba {pct(c.wape_prueba)} · rango p10–p90: {pct(demanda.rango.p10)} a +{pct(demanda.rango.p90)}.</p>
          <span className="mt-3 inline-block text-xs text-violet-200 group-hover:text-white">Explorar análisis →</span>
        </Link>
        <Link href="/control" className="vidrio group rounded-2xl p-5 transition hover:border-violet-200/20 hover:bg-white/[0.05]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Control operativo</p>
          <h2 className="mt-2 text-base font-semibold text-white">Señal de atención prioritaria</h2>
          <p className="mt-1 text-sm text-slate-400">{idiomas ? `Idiomas y Comunicación muestra una señal desde ${idiomas.primera_senal}. Conviene revisar capacidad y registros.` : 'Revisa las señales operativas del servicio.'}</p>
          <span className="mt-3 inline-block text-xs text-violet-200 group-hover:text-white">Ver control →</span>
        </Link>
      </section>

      <details className="vidrio group rounded-[1.4rem] p-5 sm:p-6">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <span>Supuestos, límites y hoja de ruta</span>
          <span aria-hidden="true" className="text-violet-200 transition group-open:rotate-180">⌄</span>
        </summary>
        <div className="mt-5 space-y-5 border-t border-white/[0.08] pt-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">Lectura correcta</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">El margen de tutorías se calcula a 4 semanas; el valor de retención, a 6 meses. Son horizontes distintos y no se suman. El modelo de riesgo ordena prioridades, pero no demuestra que contactar a alguien cause una renovación.</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">Calidad y revisión</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">PR-AUC de prueba: {num(c.pr_auc_prueba, 3)}. La ventaja sobre una regla sencilla es moderada; la recomendación debe revisarse por una persona y evaluarse en un piloto antes de ampliarla. El LLM del chat no fue evaluado dentro del Colab.</p>
            </div>
          </div>
          <details className="rounded-xl border border-white/[0.08] bg-black/10 p-4">
            <summary className="cursor-pointer text-xs font-medium text-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">Ver riesgos registrados y acciones propuestas</summary>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-400">
              {r.riesgos.map((riesgo) => <li key={riesgo}>{riesgo}</li>)}
            </ul>
            <h3 className="mb-3 mt-5 text-xs font-semibold text-slate-200">Hoja de ruta</h3>
            <Tabla filas={r.hoja_ruta} />
            <p className="mt-3 text-xs leading-relaxed text-amber-100/80"><b>Detener si:</b> {r.detener_si}</p>
          </details>
          <p className="text-[10px] text-slate-500">Datos {inicio.meta.version_datos} · generados {inicio.meta.generado} · decisión base {inicio.meta.fecha_decision}.</p>
        </div>
      </details>

      <nav aria-label="Más secciones" className="flex flex-wrap gap-2 pt-1">
        {PESTANAS.slice(1).map((p) => (
          <Link key={p.ruta} href={p.ruta} className="rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-[11px] text-slate-400 transition hover:border-white/15 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">{p.nombre}</Link>
        ))}
      </nav>
    </div>
  );
}
