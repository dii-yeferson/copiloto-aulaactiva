'use client';
import { useState } from 'react';
import { Barras } from '@/components/graficos';
import { Tarjeta, Lectura } from '@/components/ui';
import { AREAS, num, soles, pct } from '@/lib/formato';

type Eval = { sesiones: Record<string, number>; sesiones_total: number; horas: number; coste_tutoria: number; sin_atender: number;
  margen_tutorias: number; mensajes: number; llamadas: number; coste_acompanamiento: number; valor_retencion: number };
type Resp = { estado: string; demanda: Record<string, number>; politica: Eval; optimo: Eval | null; mejora_margen?: number };

// Plan de noviembre: la API vuelve a resolver el modelo de PuLP con los supuestos elegidos
export default function Plan() {
  const [efecto, setEfecto] = useState(0.02);
  const [demandaPct, setDemandaPct] = useState(0);
  const [horas, setHoras] = useState(240);
  const [presupuesto, setPresupuesto] = useState(12000);
  const [resp, setResp] = useState<Resp | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const calcular = async () => {
    setCargando(true); setError('');
    try {
      const r = await fetch('/api/py/optimizar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ efecto, demanda_pct: demandaPct, horas_tot: horas, pres_tut: presupuesto }) });
      if (!r.ok) throw new Error(`la API respondió ${r.status}`);
      setResp(await r.json());
    } catch (e) {
      setError(`No se pudo calcular el plan: ${(e as Error).message}. Revise que la API esté activa.`);
    } finally { setCargando(false); }
  };

  const o = resp?.optimo;
  const p = resp?.politica;
  const barras = resp ? AREAS.map((a) => ({ area: a, demanda: resp.demanda[a], politica: p!.sesiones[a], optimo: o ? o.sesiones[a] : 0 })) : [];

  return (
    <div>
      <div className="mb-4 grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Efecto del contacto
          <select value={efecto} onChange={(e) => setEfecto(+e.target.value)} className="mt-2 w-full rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-white outline-none">
            <option value={0}>0 (bajo)</option><option value={0.02}>0,02 (medio)</option><option value={0.06}>0,06 (alto)</option>
          </select>
        </label>
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Cambio de la demanda: <b className="tabular">{demandaPct} %</b>
          <input type="range" min={-20} max={40} step={5} value={demandaPct} onChange={(e) => setDemandaPct(+e.target.value)} className="deslizador mt-3" />
        </label>
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Horas de tutoría: <b className="tabular">{horas}</b>
          <input type="range" min={150} max={300} step={10} value={horas} onChange={(e) => setHoras(+e.target.value)} className="deslizador mt-3" />
        </label>
        <label className="vidrio-suave block p-3.5 text-sm text-white/70">Presupuesto de tutoría: <b className="tabular">{soles(presupuesto)}</b>
          <input type="range" min={5000} max={15000} step={500} value={presupuesto} onChange={(e) => setPresupuesto(+e.target.value)} className="deslizador mt-3" />
        </label>
      </div>
      <button onClick={calcular} disabled={cargando} className="mb-4 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white/85 disabled:opacity-50">
        {cargando ? 'Calculando…' : 'Calcular plan'}
      </button>
      {error && <p className="vidrio-suave mb-4 !border-alto/30 p-3 text-sm text-alto">{error}</p>}
      {resp && !o && (
        <p className="vidrio-suave mb-4 !border-medio/30 p-3 text-sm text-medio">
          Estado del solver: <b className="tabular">{resp.estado}</b>. Con estos supuestos no existe un plan que cumpla todas las restricciones
          (por ejemplo, el presupuesto no alcanza para la reserva mínima de cada área). No se muestra ningún resultado como óptimo.
        </p>
      )}
      {o && p && (
        <>
          <div className="mb-4 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))]">
            <Tarjeta titulo="Margen de tutorías (óptimo)" valor={soles(o.margen_tutorias)} nota={`política actual ${soles(p.margen_tutorias)}`} />
            <Tarjeta titulo="Mejora" valor={soles(resp.mejora_margen)} nota={pct((o.margen_tutorias - p.margen_tutorias) / Math.abs(p.margen_tutorias))} />
            <Tarjeta titulo="Solicitudes sin atender" valor={num(o.sin_atender)} nota={`política actual ${num(p.sin_atender)}`} />
            <Tarjeta titulo="Mensajes / llamadas" valor={`${num(o.mensajes)} / ${num(o.llamadas)}`} nota={`valor de retención ${soles(o.valor_retencion)}`} />
          </div>
          <Barras datos={barras} x="area" series={[{ clave: 'demanda', nombre: 'demanda' }, { clave: 'politica', nombre: 'política actual' }, { clave: 'optimo', nombre: 'óptimo' }]} />
          <Lectura>
            Estado del solver: {resp.estado}. El óptimo usa {num(o.sesiones_total)} sesiones ({num(o.horas)} h, {soles(o.coste_tutoria)} de {soles(presupuesto)}) y
            llena primero las áreas de mayor margen por sesión (Idiomas S/ 24, Gestión S/ 21) respetando la reserva mínima de cada área.
            La política actual se evalúa con las mismas fórmulas; por construcción su margen nunca puede superar al óptimo.
            Retención (6 meses) y tutorías (4 semanas) no se suman.
          </Lectura>
        </>
      )}
    </div>
  );
}
