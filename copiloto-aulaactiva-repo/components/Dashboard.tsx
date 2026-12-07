'use client';
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import demanda from '@/public/data/demanda.json';
import control from '@/public/data/control.json';
import suscriptores from '@/public/data/suscriptores.json';
import MenuLateral from '@/components/MenuLateral';
import BarraSuperior from '@/components/BarraSuperior';
import AgentChat, { type EstadoServidor } from '@/components/AgentChat';
import { LogoAgente } from '@/components/Iconos';
import Resumen from '@/components/vistas/Resumen';
import Riesgo from '@/components/vistas/Riesgo';
import Suscriptor from '@/components/vistas/Suscriptor';
import PlanVista from '@/components/vistas/PlanVista';
import ControlVista from '@/components/vistas/ControlVista';
import DemandaVista from '@/components/vistas/DemandaVista';
import GobiernoVista from '@/components/vistas/GobiernoVista';
import { CARTERA, SOBRE_UMBRAL } from '@/lib/cartera';
import { num } from '@/lib/formato';
import { esVista, VISTAS, type VistaId } from '@/lib/vistas';

const fecha = (iso: string) => new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso + 'T12:00:00'));
const ULTIMA_SEMANA = demanda.historia['Datos y Analítica'].semanas.at(-1)!;
const INICIO_PLAN = demanda.semanas_plan[0];
const FIN_PLAN = new Date(new Date(demanda.semanas_plan.at(-1)! + 'T12:00:00').getTime() + 6 * 864e5).toISOString().slice(0, 10);
const PERIODO = `Datos hasta ${fecha(ULTIMA_SEMANA)} · predicción ${fecha(INICIO_PLAN)} – ${fecha(FIN_PLAN)}`;
const MODELO = `${suscriptores.churn.elegido} · umbral ${num(suscriptores.churn.umbral, 2)}`;

// Hook simple de media query (pantallas anchas ≥ 1536 px)
function useAncho(consulta: string) {
  const [coincide, setCoincide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const cambio = () => setCoincide(m.matches);
    cambio();
    m.addEventListener('change', cambio);
    return () => m.removeEventListener('change', cambio);
  }, [consulta]);
  return coincide;
}

export default function Dashboard() {
  const [vista, setVista] = useState<VistaId>('resumen');
  const [menuPlegado, setMenuPlegado] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const ancho = useAncho('(min-width: 1536px)');
  const [agenteAbierto, setAgenteAbierto] = useState(false);
  const [estadoChat, setEstadoChat] = useState({ conversaciones: 0, trabajando: false });
  const [pendiente, setPendiente] = useState<{ id: number; texto: string } | null>(null);
  const [servidor, setServidor] = useState<EstadoServidor>({ cargando: true, disponible: false, error: false, proveedor: '', modelo: '' });
  const [busqueda, setBusqueda] = useState('');
  const [area, setArea] = useState('');
  const [suscriptorId, setSuscriptorId] = useState(CARTERA[0].id_cliente);

  // La vista activa se sincroniza con el hash de la URL
  useEffect(() => {
    const leer = () => {
      const h = window.location.hash.replace('#', '');
      const [v, id] = h.split('/');
      if (esVista(v)) setVista(v);
      if (v === 'suscriptor' && id && CARTERA.some((s) => s.id_cliente === id)) setSuscriptorId(id);
    };
    leer();
    window.addEventListener('hashchange', leer);
    return () => window.removeEventListener('hashchange', leer);
  }, []);

  useEffect(() => { setAgenteAbierto(ancho); }, [ancho]);

  useEffect(() => {
    fetch('/api/py/modo')
      .then(async (r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((m) => setServidor({ cargando: false, disponible: Boolean(m.ia_disponible), error: false, proveedor: m.proveedor || '', modelo: m.modelo || '' }))
      .catch(() => setServidor({ cargando: false, disponible: false, error: true, proveedor: '', modelo: '' }));
  }, []);

  const irA = useCallback((v: VistaId, id?: string) => {
    setVista(v);
    setMenuMovil(false);
    const hash = v === 'suscriptor' && id ? `#suscriptor/${id}` : `#${v}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const abrirSuscriptor = useCallback((id: string) => { setSuscriptorId(id); setBusqueda(''); irA('suscriptor', id); }, [irA]);
  const filtrarArea = useCallback((a: string) => { setArea(a === 'Todas las áreas' ? '' : a); irA('riesgo'); }, [irA]);
  const preguntar = useCallback((texto: string) => {
    setPendiente({ id: Date.now(), texto });
    if (!ancho) setAgenteAbierto(true);
    else setAgenteAbierto(true);
  }, [ancho]);
  const alEstado = useCallback((e: { conversaciones: number; trabajando: boolean }) => setEstadoChat(e), []);
  const consumida = useCallback(() => setPendiente(null), []);

  const enAsistente = vista === 'asistente';
  const datosVista = VISTAS.find((v) => v.id === vista)!;
  const contadores = {
    riesgo: SOBRE_UMBRAL.length,
    suscriptor: suscriptorId,
    asistente: estadoChat.conversaciones || undefined,
    control: control.episodios.length,
  };

  const chat = (variante: 'panel' | 'flotante' | 'completo', cerrar?: () => void) => (
    <AgentChat variante={variante} servidor={servidor} pendiente={pendiente} onConsumida={consumida} onEstado={alEstado} onCerrar={cerrar} />
  );

  const contenido = () => {
    switch (vista) {
      case 'resumen': return <Resumen onAbrir={abrirSuscriptor} onArea={filtrarArea} onPreguntar={preguntar} irA={(v) => irA(v)} />;
      case 'riesgo': return <Riesgo busqueda={busqueda} area={area} onArea={(a) => setArea(a === 'Todas las áreas' ? '' : a)} onAbrir={abrirSuscriptor} />;
      case 'suscriptor': return <Suscriptor id={suscriptorId} onAbrir={abrirSuscriptor} />;
      case 'asistente': return <div className="mx-auto w-full max-w-[1240px]">{chat('completo')}</div>;
      case 'plan': return <PlanVista />;
      case 'control': return <ControlVista />;
      case 'demanda': return <DemandaVista />;
      case 'gobierno': return <GobiernoVista />;
    }
  };

  return (
    <div className="mx-auto flex max-w-[2200px] items-start gap-3 p-3">
      <div className="hidden lg:block">
        <MenuLateral activa={vista} onElegir={irA} plegado={menuPlegado} onPlegar={() => setMenuPlegado((p) => !p)} contadores={contadores} />
      </div>

      <AnimatePresence>
        {menuMovil && (
          <>
            <motion.div key="velo-menu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenuMovil(false)} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
            <motion.div key="cajon-menu" initial={{ x: -320 }} animate={{ x: 0 }} exit={{ x: -320 }} transition={{ type: 'spring', stiffness: 300, damping: 34 }} className="fixed inset-y-0 left-0 z-50 lg:hidden">
              <MenuLateral enCajon activa={vista} onElegir={irA} plegado={false} onPlegar={() => {}} contadores={contadores} onCerrar={() => setMenuMovil(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <BarraSuperior titulo={datosVista.titulo} subtitulo={PERIODO} modelo={MODELO} servidor={servidor}
          agenteAbierto={agenteAbierto && !enAsistente} onAgente={() => (enAsistente ? irA('resumen') : setAgenteAbierto((a) => !a))}
          onMenu={() => setMenuMovil(true)} busqueda={busqueda} onBusqueda={setBusqueda} onAbrir={abrirSuscriptor} />
        <main className="min-w-0">
          <AnimatePresence mode="wait">
            <motion.div key={vista} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              {contenido()}
            </motion.div>
          </AnimatePresence>
          <footer className="px-2 pb-2 pt-5 text-[11px] text-white/30">Copiloto AulaActiva · Grupo 5 · TECSUP 2026-II · cifras del Colab del proyecto</footer>
        </main>
      </div>

      {/* Asistente fijo a la derecha en pantallas anchas */}
      {ancho && agenteAbierto && !enAsistente && <aside className="sticky top-3 w-[400px] shrink-0">{chat('panel', () => setAgenteAbierto(false))}</aside>}

      {/* Asistente flotante en pantallas menores */}
      <AnimatePresence>
        {!ancho && agenteAbierto && !enAsistente && (
          <motion.aside key="agente-flotante" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 300, damping: 34 }}
            className="fixed inset-y-0 right-0 z-50 w-full max-w-[430px] sm:p-3">
            {chat('flotante', () => setAgenteAbierto(false))}
          </motion.aside>
        )}
      </AnimatePresence>

      {!agenteAbierto && !enAsistente && (
        <button type="button" onClick={() => setAgenteAbierto(true)} className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-white py-2 pl-2 pr-4 text-sm font-semibold text-black shadow-[0_12px_40px_-10px_rgba(0,0,0,0.7)] transition hover:scale-[1.03]">
          <LogoAgente className="h-7 w-7" />Agente
          {estadoChat.trabajando && <span aria-label="El asistente está trabajando" className="h-2 w-2 animate-pulse rounded-full bg-acento" />}
        </button>
      )}
    </div>
  );
}
