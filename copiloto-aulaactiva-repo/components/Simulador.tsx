'use client';
import { useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, ResponsiveContainer } from 'recharts';
import { Tarjeta, Lectura, Supuesto } from '@/components/ui';
import { num, soles } from '@/lib/formato';

type Sus = { p_churn: number; clv6: number };

// Simulador de campaña de retención (como en el LAB-D15), calculado en el navegador con la cartera del Colab
export default function Simulador({ cartera, umbralColab }: { cartera: Sus[]; umbralColab: number }) {
  const [umbral, setUmbral] = useState(umbralColab);
  const [efecto, setEfecto] = useState(0.02);
  const [coste, setCoste] = useState(1);

  // Resultado de contactar a todos los que tienen probabilidad ≥ umbral
  const evaluar = (u: number) => {
    const sel = cartera.filter((s) => s.p_churn >= u);
    const valor = sel.reduce((acc, s) => acc + s.p_churn * efecto * Math.max(s.clv6, 0), 0);
    return { umbral: u, contactos: sel.length, coste: sel.length * coste, valor, neto: valor - sel.length * coste };
  };
  const actual = evaluar(umbral);
  // Curva del beneficio neto para todos los umbrales; se marca el mejor
  const curva = useMemo(
    () => Array.from({ length: 61 }, (_, k) => evaluar(Math.round(k) / 100)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [efecto, coste, cartera],
  );
  const mejor = curva.reduce((a, b) => (b.neto > a.neto ? b : a), curva[0]);

  return (
    <div>
      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Umbral de probabilidad: <b className="tabular">{umbral.toFixed(2)}</b>
          <input type="range" min={0} max={0.6} step={0.01} value={umbral} onChange={(e) => setUmbral(+e.target.value)} className="deslizador mt-3" />
        </label>
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Efecto del contacto en la renovación
          <select value={efecto} onChange={(e) => setEfecto(+e.target.value)} className="mt-2 w-full rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-white outline-none">
            <option value={0}>0 (bajo)</option><option value={0.02}>0,02 (medio)</option><option value={0.06}>0,06 (alto)</option>
          </select>
        </label>
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Costo por contacto (S/)
          <input type="number" min={0} step={0.5} value={coste} onChange={(e) => setCoste(+e.target.value)} className="mt-2 w-full rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-white outline-none" />
        </label>
      </div>
      <div className="mb-4 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))]">
        <Tarjeta titulo="Suscriptores contactados" valor={num(actual.contactos)} />
        <Tarjeta titulo="Costo de la campaña" valor={soles(actual.coste)} />
        <Tarjeta titulo="Valor retenido esperado (6 meses)" valor={soles(actual.valor)} />
        <Tarjeta titulo="Beneficio neto esperado" valor={soles(actual.neto)} />
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={curva} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
          <XAxis dataKey="umbral" type="number" domain={[0, 0.6]} tick={{ fontSize: 11, fill: 'rgba(235,235,245,0.45)' }} tickFormatter={(v) => v.toFixed(2)} />
          <YAxis tick={{ fontSize: 11, fill: 'rgba(235,235,245,0.45)' }} tickFormatter={(v) => num(v)} />
          <Tooltip contentStyle={{ background: 'rgba(21,16,31,0.94)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 16 }} formatter={(v: number) => soles(v)} labelFormatter={(v) => `umbral ${Number(v).toFixed(2)}`} />
          <Line isAnimationActive={false} type="monotone" dataKey="neto" name="beneficio neto" stroke="#a78bfa" strokeWidth={2} dot={false} />
          <ReferenceLine x={mejor.umbral} stroke="#34d399" label={{ value: `mejor ${mejor.umbral.toFixed(2)}`, fill: '#16a34a', fontSize: 12 }} />
          <ReferenceLine x={umbral} stroke="#fbbf24" strokeDasharray="4 4" />
        </LineChart>
      </ResponsiveContainer>
      <Lectura>
        Con estos supuestos el beneficio neto esperado es máximo con umbral {mejor.umbral.toFixed(2)} ({num(mejor.contactos)} contactos, {soles(mejor.neto)}).
        {efecto === 0 && ' Con efecto 0 cualquier contacto solo cuesta: lo correcto es no contactar.'}
        {' '}El Colab fijó el umbral {umbralColab.toFixed(2)} en validación con lo que realmente pasó (efecto medio); esta curva usa el valor esperado de la cartera de noviembre, por eso pueden diferir.
      </Lectura>
      <Supuesto>el efecto del contacto (0; 0,02; 0,06) viene del enunciado y no está demostrado; solo se cuenta a suscriptores con consentimiento.</Supuesto>
    </div>
  );
}
