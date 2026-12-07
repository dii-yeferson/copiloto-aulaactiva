'use client';
import { useMemo, useState } from 'react';
import inicio from '@/public/data/inicio.json';
import demanda from '@/public/data/demanda.json';
import control from '@/public/data/control.json';
import Seccion from '@/components/Seccion';
import { Tarjeta, FilaKpi, Tabla, Segmentado } from '@/components/ui';
import { Histograma, Lineas } from '@/components/graficos';
import { Icono } from '@/components/Iconos';
import { AREAS_CARTERA, CARTERA, SOBRE_UMBRAL } from '@/lib/cartera';
import { AREAS, COLOR_NIVEL, nivelDe, num, pct, soles, UMBRAL } from '@/lib/formato';

const ACCIONES = [
  '¿Para qué sirve esta aplicación?',
  '¿Cuántos suscriptores hay por segmento?',
  '¿Qué área tuvo más solicitudes de tutoría en las últimas 4 semanas?',
  '¿Cuántas horas de tutoría tiene disponibles cada área?',
];

export default function Resumen({ onAbrir, onArea, onPreguntar, irA }: {
  onAbrir: (id: string) => void; onArea: (a: string) => void; onPreguntar: (t: string) => void; irA: (v: 'riesgo' | 'plan' | 'control') => void;
}) {
  const c = inicio.cifras;
  const r = inicio.recomendacion;
  const [rango, setRango] = useState<'todo' | '52' | '26'>('todo');
  const idiomas = control.resumen.find((x) => x.area === 'Idiomas y Comunicación');

  // Histograma en tramos de 0,02 de probabilidad
  const histograma = useMemo(() => {
    const ancho = 0.02;
    const max = Math.ceil(CARTERA[0].p_churn / ancho);
    return Array.from({ length: max }, (_, k) => {
      const desde = k * ancho;
      return { tramo: desde + ancho / 2, etiqueta: `${num(desde, 2)} – ${num(desde + ancho, 2)}`, nivel: nivelDe(desde + ancho / 2),
        suscriptores: CARTERA.filter((s) => s.p_churn >= desde && s.p_churn < desde + ancho).length };
    });
  }, []);

  const porArea = AREAS_CARTERA.map((a) => ({ area: a, n: SOBRE_UMBRAL.filter((s) => s.area_principal === a).length })).sort((a, b) => b.n - a.n);
  const maxArea = Math.max(...porArea.map((x) => x.n), 1);

  const serie = useMemo(() => {
    const sem = demanda.historia[AREAS[0]].semanas;
    const filas = sem.map((s, i) => Object.fromEntries([['semana', s], ...AREAS.map((a) => [a, demanda.historia[a].solicitado[i]])]));
    return rango === 'todo' ? filas : filas.slice(-Number(rango));
  }, [rango]);

  return (
    <div className="space-y-3">
      <FilaKpi>
        <Tarjeta titulo="Suscriptores" valor={num(c.suscriptores)} nota={`${num(c.cartera_con_consentimiento)} con consentimiento`} />
        <Tarjeta titulo="Sobre el umbral" valor={num(SOBRE_UMBRAL.length)} nota={`probabilidad ≥ ${num(UMBRAL, 2)}`} tono="alto" />
        <Tarjeta titulo="Demanda · 4 semanas" valor={num(c.demanda_4sem)} nota="solicitudes de tutoría" />
        <Tarjeta titulo="Margen de tutorías" valor={soles(c.margen_tutorias_optimo)} nota={`${soles(c.margen_tutorias_optimo - c.margen_tutorias_politica)} sobre la política`} tono="bajo" />
        <Tarjeta titulo="Mensajes" valor={num(c.mensajes_optimo)} nota="para revisión humana" tono="acento" />
      </FilaKpi>

      <div className="grid gap-3 xl:grid-cols-2">
        <Seccion titulo="Top 10 de riesgo" subtitulo="Probabilidad de no renovar en noviembre"
          acciones={<button type="button" onClick={(e) => { e.stopPropagation(); irA('riesgo'); }} className="rounded-full bg-white/[0.08] px-3 py-1.5 text-xs text-white/75 transition hover:bg-white/15">Ver todo</button>}>
          <ol className="space-y-1">
            {CARTERA.slice(0, 10).map((s, i) => {
              const color = COLOR_NIVEL[nivelDe(s.p_churn)];
              return (
                <li key={s.id_cliente}>
                  <button type="button" onClick={() => onAbrir(s.id_cliente)} className="grid w-full grid-cols-[1.5rem_6.5rem_minmax(0,1fr)_4rem] items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-white/[0.06]">
                    <span className="tabular text-xs text-white/35">{i + 1}</span>
                    <span className="tabular text-sm font-medium text-white">{s.id_cliente}</span>
                    <span className="h-1.5 rounded-full bg-white/10"><span className="block h-full rounded-full" style={{ width: `${s.p_churn * 100 / CARTERA[0].p_churn}%`, background: color }} /></span>
                    <span className="tabular text-right text-sm font-semibold" style={{ color }}>{pct(s.p_churn)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </Seccion>

        <div className="space-y-3">
          <Seccion titulo="Distribución del riesgo" subtitulo="Suscriptores por tramo de probabilidad" ayuda="Verde: bajo la tasa base (10 %). Amarillo: entre la tasa base y el umbral. Rosa: desde el umbral 0,17 del Colab.">
            <Histograma datos={histograma} umbral={UMBRAL} />
          </Seccion>
          <Seccion titulo="Áreas con más suscriptores sobre el umbral" subtitulo="Haz clic para filtrar el ranking">
            <div className="space-y-2">
              {porArea.map((a) => (
                <button key={a.area} type="button" onClick={() => onArea(a.area)} className="grid w-full grid-cols-[minmax(0,11rem)_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-white/[0.06]">
                  <span className="truncate text-sm text-white/80">{a.area}</span>
                  <span className="h-2 rounded-full bg-white/10"><span className="block h-full rounded-full bg-alto/85" style={{ width: `${a.n * 100 / maxArea}%` }} /></span>
                  <span className="tabular text-right text-sm font-semibold text-white">{num(a.n)}</span>
                </button>
              ))}
            </div>
          </Seccion>
        </div>
      </div>

      <Seccion titulo="Solicitudes de tutoría por semana" subtitulo="Lo solicitado por área (historia del Colab)"
        acciones={<Segmentado valor={rango} onCambio={setRango} opciones={[{ id: 'todo', nombre: 'Todo' }, { id: '52', nombre: '1 año' }, { id: '26', nombre: '6 meses' }]} />}>
        <Lineas datos={serie} x="semana" series={[...AREAS]} />
      </Seccion>

      <div className="grid gap-3 xl:grid-cols-[1.2fr_0.8fr]">
        <Seccion titulo="Decisión propuesta · noviembre" subtitulo="Asignar las tutorías según demanda y capacidad">
          <p className="text-sm leading-relaxed text-white/75">{r.decision}</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {Object.entries(c.sesiones_optimas).map(([area, n]) => (
              <div key={area} className="vidrio-suave p-3"><p className="text-[11px] text-white/45">{area}</p><p className="tabular mt-1 text-xl font-semibold text-white">{num(n)}</p><p className="text-[10px] text-white/35">sesiones</p></div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-medio/90">El envío de {num(c.mensajes_optimo)} mensajes usa un efecto supuesto de {num(0.02, 2)}; necesita revisión humana y un piloto con grupo de control.</p>
          {idiomas && <p className="mt-2 text-xs text-white/45">Control: Idiomas y Comunicación muestra señal desde {idiomas.primera_senal}. <button type="button" onClick={() => irA('control')} className="text-acento-claro hover:text-white">Ver control →</button></p>}
        </Seccion>
        <Seccion titulo="Acciones rápidas" subtitulo="Envía la pregunta al asistente">
          <div className="grid gap-2">
            {ACCIONES.map((a) => (
              <button key={a} type="button" onClick={() => onPreguntar(a)} className="vidrio-suave flex items-center justify-between gap-3 px-4 py-3 text-left text-sm text-white/80 transition hover:bg-white/10 hover:text-white">
                {a}<Icono nombre="flecha" className="h-4 w-4 shrink-0 text-white/35" />
              </button>
            ))}
          </div>
        </Seccion>
      </div>

      <Seccion abierta={false} titulo="Supuestos, riesgos y hoja de ruta" subtitulo={`Datos ${inicio.meta.version_datos} · generados ${inicio.meta.generado}`}>
        <p className="text-sm leading-relaxed text-white/65">{r.beneficio}</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-white/65">{r.riesgos.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="titulo-panel mb-2 mt-4">Hoja de ruta</p>
        <Tabla filas={r.hoja_ruta} />
        <p className="mt-3 text-xs text-medio/90"><b>Detener si:</b> {r.detener_si}</p>
      </Seccion>
    </div>
  );
}
