'use client';
import { useState } from 'react';
import { Carta } from '@/components/graficos';
import { AREAS } from '@/lib/formato';

type Fila = Record<string, string | number | boolean | null>;

// Selector de área + carta p (proporción de solicitudes en alerta) y carta X̄ (tiempo medio de primera respuesta)
export default function Control({ cartaP, cartaX, meta }: { cartaP: Fila[]; cartaX: Fila[]; meta: number }) {
  const [area, setArea] = useState<string>(AREAS[2]);
  const p = cartaP.filter((f) => f.area === area).map((f) => ({ ...f, senal: f.fuera }));
  const x = cartaX.filter((f) => f.area === area);
  return (
    <div>
      <select value={area} onChange={(e) => setArea(e.target.value)} className="mb-3 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm">
        {AREAS.map((a) => <option key={a}>{a}</option>)}
      </select>
      <p className="text-sm font-medium">Carta p semanal: proporción de solicitudes marcadas por Isolation Forest</p>
      <Carta datos={p as any} valor={{ clave: 'tasa', nombre: 'proporción en alerta' }} limites={[{ clave: 'lsc', nombre: 'límite superior' }, { clave: 'pbar', nombre: 'p̄ base 2025' }]} />
      <p className="mt-4 text-sm font-medium">Carta X̄: tiempo medio de primera respuesta (min)</p>
      <Carta datos={x as any} valor={{ clave: 'media', nombre: 'media semanal' }} limites={[{ clave: 'ucl', nombre: 'LSC' }, { clave: 'lcl', nombre: 'LIC' }]} meta={meta} />
      <p className="text-xs text-slate-400">Los puntos rojos son semanas con señal.</p>
    </div>
  );
}
