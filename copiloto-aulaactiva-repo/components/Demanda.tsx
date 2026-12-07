'use client';
import { useState } from 'react';
import { Pronostico } from '@/components/graficos';
import { AREAS } from '@/lib/formato';
import { Selector } from '@/components/ui';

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
      <div className="mb-3"><Selector etiqueta="Área" valor={area} opciones={AREAS} onCambio={setArea} /></div>
      <Pronostico datos={datos as any} />
    </div>
  );
}
