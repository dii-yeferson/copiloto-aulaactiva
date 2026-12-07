'use client';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ResponsiveContainer, LineChart, Line, ReferenceLine, Area, ComposedChart, Cell,
} from 'recharts';
import { COLORES, COLOR_NIVEL, num, type Nivel } from '@/lib/formato';

type Fila = Record<string, string | number | null>;
// Estilo del tooltip sobre fondo oscuro
const TT = { background: 'rgba(21,16,31,0.94)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 16, color: '#f5f5f7', fontVariantNumeric: 'tabular-nums' as const };
const EJE = { fontSize: 11, fill: 'rgba(235,235,245,0.45)' };
const REJILLA = 'rgba(255,255,255,0.07)';

// Barras agrupadas genéricas
export function Barras({ datos, x, series, alto = 280, horizontal = false }: { datos: Fila[]; x: string; series: { clave: string; nombre: string }[]; alto?: number; horizontal?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <BarChart data={datos} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 10, right: 20, left: horizontal ? 120 : 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={REJILLA} />
        {horizontal ? <><XAxis type="number" tick={EJE} tickFormatter={(v) => num(v, 2)} /><YAxis type="category" dataKey={x} width={120} tick={EJE} /></>
          : <><XAxis dataKey={x} tick={EJE} /><YAxis tick={EJE} tickFormatter={(v) => num(v, Math.abs(v) < 1 && v !== 0 ? 2 : 0)} /></>}
        <Tooltip contentStyle={TT} labelStyle={{ color: '#f5f5f7' }} formatter={(v: number) => num(v, 2)} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'rgba(235,235,245,0.6)' }} />
        {series.map((s, i) => <Bar isAnimationActive={false} key={s.clave} dataKey={s.clave} name={s.nombre} fill={COLORES[i % COLORES.length]} radius={[6, 6, 6, 6]} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

// Serie con límites de control (carta X̄ o carta p)
export function Carta({ datos, valor, limites, meta, alto = 260 }: { datos: Fila[]; valor: { clave: string; nombre: string }; limites: { clave: string; nombre: string }[]; meta?: number; alto?: number }) {
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <LineChart data={datos} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={REJILLA} />
        <XAxis dataKey="semana" tick={EJE} minTickGap={30} />
        <YAxis tick={EJE} tickFormatter={(v) => num(v, 2)} />
        <Tooltip contentStyle={TT} labelStyle={{ color: '#f5f5f7' }} formatter={(v: number) => num(v, 3)} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'rgba(235,235,245,0.6)' }} />
        <Line isAnimationActive={false} type="monotone" dataKey={valor.clave} name={valor.nombre} stroke="#a78bfa" dot={(p: { cx: number; cy: number; payload: Fila; index: number }) =>
          <circle key={p.index} cx={p.cx} cy={p.cy} r={p.payload.senal ? 4 : 1.5} fill={p.payload.senal ? '#fb7185' : '#a78bfa'} />} />
        {limites.map((l) => <Line isAnimationActive={false} key={l.clave} type="stepAfter" dataKey={l.clave} name={l.nombre} stroke="rgba(235,235,245,0.4)" strokeDasharray="5 5" dot={false} />)}
        {meta !== undefined && <ReferenceLine y={meta} stroke="#fbbf24" label={{ value: 'meta', fill: '#fbbf24', fontSize: 11 }} />}
      </LineChart>
    </ResponsiveContainer>
  );
}

// Historia + pronóstico con banda p10–p90
export function Pronostico({ datos }: { datos: Fila[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart data={datos} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={REJILLA} />
        <XAxis dataKey="semana" tick={EJE} minTickGap={30} />
        <YAxis tick={EJE} />
        <Tooltip contentStyle={TT} labelStyle={{ color: '#f5f5f7' }} formatter={(v: number | number[]) => (Array.isArray(v) ? `${num(v[0])} – ${num(v[1])}` : num(v, 1))} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'rgba(235,235,245,0.6)' }} />
        <Area isAnimationActive={false} dataKey="rango" name="rango p10–p90" fill="rgba(251,191,36,0.18)" stroke="none" />
        <Line isAnimationActive={false} dataKey="solicitado" name="solicitado" stroke="#a78bfa" dot={false} />
        <Line isAnimationActive={false} dataKey="atendido" name="atendido" stroke="#94a3b8" strokeDasharray="3 3" dot={false} />
        <Line isAnimationActive={false} dataKey="pronostico" name="pronóstico" stroke="#fbbf24" strokeWidth={2} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

// Histograma del riesgo coloreado por nivel, con la línea del umbral
export function Histograma({ datos, umbral, alto = 220 }: { datos: { tramo: number; etiqueta: string; suscriptores: number; nivel: Nivel }[]; umbral: number; alto?: number }) {
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <BarChart data={datos} margin={{ top: 14, right: 8, left: -14, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={REJILLA} vertical={false} />
        <XAxis dataKey="tramo" type="number" domain={[0, 'dataMax']} tick={EJE} tickFormatter={(v) => num(v, 2)} />
        <YAxis tick={EJE} />
        <Tooltip contentStyle={TT} labelStyle={{ color: '#f5f5f7' }} cursor={{ fill: 'rgba(255,255,255,0.05)' }} labelFormatter={(_, p) => (p?.[0]?.payload?.etiqueta ?? '')} formatter={(v: number) => [num(v), 'suscriptores']} />
        <Bar isAnimationActive={false} dataKey="suscriptores" radius={[5, 5, 0, 0]}>
          {datos.map((d) => <Cell key={d.tramo} fill={COLOR_NIVEL[d.nivel]} fillOpacity={0.85} />)}
        </Bar>
        <ReferenceLine x={umbral} stroke="#fff" strokeDasharray="4 4" label={{ value: `umbral ${num(umbral, 2)}`, fill: '#fff', fontSize: 11, position: 'top' }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// Líneas simples por serie (solicitudes semanales por área)
export function Lineas({ datos, x, series, alto = 260 }: { datos: Fila[]; x: string; series: string[]; alto?: number }) {
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <LineChart data={datos} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={REJILLA} vertical={false} />
        <XAxis dataKey={x} tick={EJE} minTickGap={36} />
        <YAxis tick={EJE} />
        <Tooltip contentStyle={TT} labelStyle={{ color: '#f5f5f7' }} formatter={(v: number) => num(v)} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'rgba(235,235,245,0.6)' }} />
        {series.map((s, i) => <Line isAnimationActive={false} key={s} type="monotone" dataKey={s} stroke={COLORES[i % COLORES.length]} strokeWidth={2} dot={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}
