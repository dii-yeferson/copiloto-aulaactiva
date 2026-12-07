'use client';
import datos from '@/public/data/suscriptores.json';
import gob from '@/public/data/gobierno.json';
import Seccion from '@/components/Seccion';
import Simulador from '@/components/Simulador';
import { Barras } from '@/components/graficos';
import { Lectura } from '@/components/ui';
import { Icono } from '@/components/Iconos';
import { CARTERA, razonesDe } from '@/lib/cartera';
import { COLOR_NIVEL, NOMBRE_NIVEL, nivelDe, num, pct, soles, UMBRAL } from '@/lib/formato';

// Indicador tipo velocímetro: 0 a 60 % de probabilidad de no renovar
function Velocimetro({ p }: { p: number }) {
  const max = 0.6;
  const ang = (v: number) => Math.PI * (1 - Math.min(v, max) / max);
  const punto = (v: number, r: number) => [100 + r * Math.cos(ang(v)), 100 - r * Math.sin(ang(v))];
  const arco = (a: number, b: number) => { const [x1, y1] = punto(a, 80); const [x2, y2] = punto(b, 80); return `M ${x1} ${y1} A 80 80 0 0 1 ${x2} ${y2}`; };
  const [ax, ay] = punto(p, 62);
  const nivel = nivelDe(p);
  return (
    <svg viewBox="0 0 200 142" className="w-full max-w-[260px]" role="img" aria-label={`Probabilidad de no renovar ${pct(p)}, nivel ${NOMBRE_NIVEL[nivel]}`}>
      <path d={arco(0, 0.1)} stroke={COLOR_NIVEL.bajo} strokeWidth="14" fill="none" strokeLinecap="round" opacity=".85" />
      <path d={arco(0.1, UMBRAL)} stroke={COLOR_NIVEL.medio} strokeWidth="14" fill="none" opacity=".85" />
      <path d={arco(UMBRAL, max)} stroke={COLOR_NIVEL.alto} strokeWidth="14" fill="none" strokeLinecap="round" opacity=".85" />
      <line x1="100" y1="100" x2={ax} y2={ay} stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="100" r="6" fill="#fff" />
      <text x="100" y="136" textAnchor="middle" className="tabular" fill="#fff" fontSize="20" fontWeight="600">{pct(p)}</text>
    </svg>
  );
}

export default function Suscriptor({ id, onAbrir }: { id: string; onAbrir: (id: string) => void }) {
  const s = CARTERA.find((x) => x.id_cliente === id) ?? CARTERA[0];
  const nivel = nivelDe(s.p_churn);
  const puesto = CARTERA.indexOf(s) + 1;
  const razones = razonesDe(s);
  const shap = gob.gobierno.shap.map((x) => ({ variable: x.variable, impacto: x['mean|SHAP|'] }));
  const vecinos = [CARTERA[puesto - 2], CARTERA[puesto]].filter(Boolean);
  const datosFicha: [string, string][] = [
    ['Área principal', s.area_principal], ['Segmento', s.segmento], ['Segmento RFM', s.segmento_rfm], ['Región', s.region],
    ['Canal', s.canal], ['Dispositivo', s.dispositivo_principal], ['Sesiones en 30 días', num(s.ses_30)], ['Días desde la última sesión', num(s.recencia_ses_d)],
  ];

  return (
    <div className="space-y-3">
      <section className="vidrio p-5">
        <div className="grid items-center gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <div className="flex flex-col items-center">
            <Velocimetro p={s.p_churn} />
            <span className="mt-1 rounded-full px-3 py-1 text-xs font-medium" style={{ background: COLOR_NIVEL[nivel] + '26', color: COLOR_NIVEL[nivel] }}>Riesgo {NOMBRE_NIVEL[nivel].toLowerCase()}</span>
          </div>
          <div className="min-w-0">
            <p className="titulo-panel">Suscriptor seudonimizado</p>
            <h2 className="tabular mt-1 text-3xl font-semibold tracking-tight text-white">{s.id_cliente}</h2>
            <p className="tabular mt-1 text-sm text-white/45">Puesto {num(puesto)} de {num(CARTERA.length)} · CLV a 6 meses {soles(s.clv6)} · valor en riesgo {soles(s.p_churn * s.clv6)}</p>
            <dl className="mt-4 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))]">
              {datosFicha.map(([k, v]) => (
                <div key={k} className="vidrio-suave px-3.5 py-2.5"><dt className="text-[11px] text-white/45">{k}</dt><dd className="tabular truncate text-sm font-medium text-white">{v}</dd></div>
              ))}
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              {vecinos.map((v) => (
                <button key={v.id_cliente} type="button" onClick={() => onAbrir(v.id_cliente)} className="rounded-full bg-white/[0.08] px-3 py-1.5 text-xs text-white/70 transition hover:bg-white/15">
                  {CARTERA.indexOf(v) < puesto - 1 ? '← ' : ''}{v.id_cliente}{CARTERA.indexOf(v) > puesto - 1 ? ' →' : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-3 xl:grid-cols-2">
        <Seccion titulo="¿Por qué este riesgo?" subtitulo="Variables que más pesan para este suscriptor (Colab)" ayuda="Las razones vienen del Colab: indican si cada variable sube o baja el riesgo de este suscriptor. A la derecha, el peso medio de cada variable en toda la cartera (SHAP).">
          <ul className="space-y-2">
            {razones.map((r) => (
              <li key={r.variable} className="vidrio-suave flex items-center justify-between px-4 py-3">
                <span className="text-sm text-white">{r.variable}</span>
                <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: r.sube ? COLOR_NIVEL.alto : COLOR_NIVEL.bajo }}>
                  <Icono nombre="enviar" className={'h-3.5 w-3.5 ' + (r.sube ? '' : 'rotate-180')} />{r.sube ? 'sube el riesgo' : 'baja el riesgo'}
                </span>
              </li>
            ))}
          </ul>
          <Lectura>Las razones ordenan prioridades; no prueban que contactar a este suscriptor cause su renovación.</Lectura>
        </Seccion>
        <Seccion titulo="Peso de cada variable en la cartera" subtitulo="Impacto medio |SHAP| del modelo elegido">
          <Barras datos={shap} x="variable" series={[{ clave: 'impacto', nombre: 'impacto medio |SHAP|' }]} horizontal alto={320} />
        </Seccion>
      </div>

      <Seccion titulo="¿Qué pasa si cambiamos el umbral?" subtitulo={`Este suscriptor ${s.p_churn >= UMBRAL ? 'entra' : 'no entra'} en la campaña con el umbral del Colab (${num(UMBRAL, 2)})`}
        ayuda="Simulador de la campaña de acompañamiento calculado en el navegador con la cartera del Colab.">
        <Simulador cartera={datos.cartera} umbralColab={datos.churn.umbral} />
      </Seccion>
    </div>
  );
}
