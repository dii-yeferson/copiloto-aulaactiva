'use client';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ResponsiveContainer, LineChart, Line, ReferenceLine, Area, ComposedChart,
} from 'recharts';
import { COLORES, num } from '@/lib/formato';

type Fila = Record<string, string | number | null>;

// Barras agrupadas genéricas
export function Barras({ datos, x, series, alto = 280, horizontal = false }: { datos: Fila[]; x: string; series: { clave: string; nombre: string }[]; alto?: number; horizontal?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <BarChart data={datos} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 10, right: 20, left: horizontal ? 120 : 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" />
        {horizontal ? <><XAxis type="number" tickFormatter={(v) => num(v, 2)} /><YAxis type="category" dataKey={x} width={120} tick={{ fontSize: 11 }} /></>
          : <><XAxis dataKey={x} tick={{ fontSize: 11 }} /><YAxis tickFormatter={(v) => num(v, Math.abs(v) < 1 && v !== 0 ? 2 : 0)} /></>}
        <Tooltip formatter={(v: number) => num(v, 2)} />
        <Legend />
        {series.map((s, i) => <Bar isAnimationActive={false} key={s.clave} dataKey={s.clave} name={s.nombre} fill={COLORES[i % COLORES.length]} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

// Serie con límites de control (carta X̄ o carta p)
export function Carta({ datos, valor, limites, meta, alto = 260 }: { datos: Fila[]; valor: { clave: string; nombre: string }; limites: { clave: string; nombre: string }[]; meta?: number; alto?: number }) {
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <LineChart data={datos} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="semana" tick={{ fontSize: 10 }} minTickGap={30} />
        <YAxis tickFormatter={(v) => num(v, 2)} />
        <Tooltip formatter={(v: number) => num(v, 3)} />
        <Legend />
        <Line isAnimationActive={false} type="monotone" dataKey={valor.clave} name={valor.nombre} stroke="#2563eb" dot={(p: { cx: number; cy: number; payload: Fila; index: number }) =>
          <circle key={p.index} cx={p.cx} cy={p.cy} r={p.payload.senal ? 4 : 1.5} fill={p.payload.senal ? '#dc2626' : '#2563eb'} />} />
        {limites.map((l) => <Line isAnimationActive={false} key={l.clave} type="stepAfter" dataKey={l.clave} name={l.nombre} stroke="#94a3b8" strokeDasharray="5 5" dot={false} />)}
        {meta !== undefined && <ReferenceLine y={meta} stroke="#ea580c" label={{ value: 'meta', fill: '#ea580c', fontSize: 11 }} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

// Historia + pronóstico con banda p10–p90
export function Pronostico({ datos }: { datos: Fila[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={datos} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="semana" tick={{ fontSize: 10 }} minTickGap={30} />
        <YAxis />
        <Tooltip formatter={(v: number | number[]) => (Array.isArray(v) ? `${num(v[0])} – ${num(v[1])}` : num(v, 1))} />
        <Legend />
        <Area isAnimationActive={false} dataKey="rango" name="rango p10–p90" fill="#fed7aa" stroke="none" />
        <Line isAnimationActive={false} dataKey="solicitado" name="solicitado" stroke="#2563eb" dot={false} />
        <Line isAnimationActive={false} dataKey="atendido" name="atendido" stroke="#94a3b8" strokeDasharray="3 3" dot={false} />
        <Line isAnimationActive={false} dataKey="pronostico" name="pronóstico" stroke="#ea580c" strokeWidth={2} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
