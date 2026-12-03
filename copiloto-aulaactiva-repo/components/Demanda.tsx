'use client';
import { useState } from 'react';
import { Pronostico } from '@/components/graficos';
import { AREAS } from '@/lib/formato';

type Hist = { semanas: string[]; solicitado: (number | null)[]; atendido: (number | null)[] };

// Selector de área + historia y pronóstico del plan de noviembre
export default function Demanda({ historia, semanasPlan, planSemanal, p10, p90 }:
  { historia: Record<string, Hist>; semanasPlan: string[]; planSemanal: Record<string, number[]>; p10: number; p90: number }) {
  const [area, setArea] = useState<string>(AREAS[0]);
  const h = historia[area];
  const datos = [
    ...h.semanas.map((s, i) => ({ semana: s, solicitado: h.solicitado[i], atendido: h.atendido[i] })),
    ...semanasPlan.map((s, i) => {
      const v = planSemanal[area][i];
      return { semana: s, pronostico: v, rango: [v * (1 + p10), v * (1 + p90)] };
    }),
  ];
  return (
    <div>
      <select value={area} onChange={(e) => setArea(e.target.value)} className="mb-3 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm">
        {AREAS.map((a) => <option key={a}>{a}</option>)}
      </select>
      <Pronostico datos={datos as any} />
    </div>
  );
}
