'use client';
import { useMemo, useState } from 'react';
import Seccion from '@/components/Seccion';
import { Selector, Segmentado } from '@/components/ui';
import RiesgoBase from '@/components/vistas/RiesgoBase';
import { AREAS_CARTERA, CARTERA, coincide } from '@/lib/cartera';
import { COLOR_NIVEL, NOMBRE_NIVEL, nivelDe, num, pct, soles, UMBRAL } from '@/lib/formato';

const TODAS = 'Todas las áreas';
const SEGMENTOS = ['Todos los segmentos', 'Básico', 'Plus', 'Pro'];

// Lista de toda la cartera ordenada por riesgo, con barra de probabilidad y color por nivel
export default function Riesgo({ busqueda, area, onArea, onAbrir }: { busqueda: string; area: string; onArea: (a: string) => void; onAbrir: (id: string) => void }) {
  const [segmento, setSegmento] = useState(SEGMENTOS[0]);
  const [solo, setSolo] = useState<'todos' | 'umbral'>('umbral');
  const [orden, setOrden] = useState<'prob' | 'valor'>('prob');
  const [limite, setLimite] = useState(60);

  const lista = useMemo(() => {
    const filtrada = CARTERA.filter((s) => (area === TODAS || !area || s.area_principal === area)
      && (segmento === SEGMENTOS[0] || s.segmento === segmento)
      && (solo === 'todos' || s.p_churn >= UMBRAL)
      && coincide(s, busqueda));
    return orden === 'prob' ? filtrada : [...filtrada].sort((a, b) => b.p_churn * b.clv6 - a.p_churn * a.clv6);
  }, [area, segmento, solo, orden, busqueda]);

  return (
    <div className="space-y-3">
      <Seccion titulo="Ranking de la cartera de noviembre" subtitulo={`${num(lista.length)} suscriptores con los filtros actuales`}
        ayuda="Probabilidad de no renovar del modelo del Colab. Alto: desde el umbral 0,17. Medio: desde la tasa base de 10 %. Bajo: por debajo."
        acciones={<Segmentado valor={orden} onCambio={setOrden} opciones={[{ id: 'prob', nombre: 'Probabilidad' }, { id: 'valor', nombre: 'Valor en riesgo' }]} />}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Selector etiqueta="Área" valor={area || TODAS} opciones={[TODAS, ...AREAS_CARTERA]} onCambio={onArea} />
          <Selector etiqueta="Segmento" valor={segmento} opciones={SEGMENTOS} onCambio={setSegmento} />
          <Segmentado valor={solo} onCambio={setSolo} opciones={[{ id: 'umbral', nombre: 'Sobre el umbral' }, { id: 'todos', nombre: 'Todos' }]} />
          {busqueda && <span className="rounded-full bg-acento/20 px-3 py-1 text-xs text-acento-claro">Búsqueda: “{busqueda}”</span>}
        </div>
        <ol className="space-y-1.5">
          {lista.slice(0, limite).map((s) => {
            const nivel = nivelDe(s.p_churn);
            return (
              <li key={s.id_cliente}>
                <button type="button" onClick={() => onAbrir(s.id_cliente)} className="grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white/[0.06] sm:grid-cols-[2.5rem_9rem_minmax(0,1fr)_6rem_6rem]">
                  <span className="tabular text-xs text-white/35">{num(CARTERA.indexOf(s) + 1)}</span>
                  <span className="min-w-0">
                    <span className="tabular block text-sm font-medium text-white">{s.id_cliente}</span>
                    <span className="block truncate text-xs text-white/45 sm:hidden">{s.area_principal}</span>
                  </span>
                  <span className="hidden min-w-0 sm:block">
                    <span className="block truncate text-xs text-white/55">{s.area_principal} · {s.segmento} · {s.region}</span>
                    <span className="mt-1.5 block h-1.5 rounded-full bg-white/10">
                      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, s.p_churn * 100 / 0.6)}%`, background: COLOR_NIVEL[nivel] }} />
                    </span>
                  </span>
                  <span className="tabular text-right text-sm font-semibold" style={{ color: COLOR_NIVEL[nivel] }}>{pct(s.p_churn)}<span className="block text-[10px] font-normal text-white/35">{NOMBRE_NIVEL[nivel]}</span></span>
                  <span className="tabular hidden text-right text-xs text-white/55 sm:block">{soles(s.p_churn * s.clv6)}<span className="block text-[10px] text-white/35">valor en riesgo</span></span>
                </button>
              </li>
            );
          })}
        </ol>
        {lista.length > limite && (
          <button type="button" onClick={() => setLimite((l) => l + 60)} className="mt-3 rounded-full bg-white/[0.08] px-4 py-2 text-xs text-white/75 transition hover:bg-white/15">Ver 60 más ({num(lista.length - limite)} restantes)</button>
        )}
        {!lista.length && <p className="py-6 text-center text-sm text-white/45">Ningún suscriptor cumple estos filtros.</p>}
      </Seccion>
      <RiesgoBase />
    </div>
  );
}
