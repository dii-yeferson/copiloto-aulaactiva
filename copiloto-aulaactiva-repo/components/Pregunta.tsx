'use client';
import { useEffect, useState } from 'react';
import { Tabla } from '@/components/ui';

type Res = { pregunta: string; modo: string; sql: string; valido: boolean; categoria: string; motivo: string; columnas: string[]; filas: unknown[][] };
type Registro = { pregunta: string; modo: string; estado: string };

export default function Pregunta() {
  const [preguntas, setPreguntas] = useState<{ id: number; pregunta: string }[]>([]);
  const [ia, setIa] = useState(false);
  const [libre, setLibre] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [registro, setRegistro] = useState<Registro[]>([]);

  useEffect(() => {
    fetch('/api/py/preguntas').then((r) => r.json()).then(setPreguntas).catch(() => setError('La API no responde.'));
    fetch('/api/py/modo').then((r) => r.json()).then((m) => setIa(m.ia_disponible)).catch(() => setIa(false));
    // El registro de la sesión se guarda solo en este navegador
    try { setRegistro(JSON.parse(localStorage.getItem('registro_consultas') || '[]')); } catch { /* sin almacenamiento */ }
  }, []);

  const consultar = async (cuerpo: object) => {
    setCargando(true); setError(''); setRes(null);
    try {
      const r = await fetch('/api/py/consulta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || r.status);
      setRes(j);
      const nuevo = [{ pregunta: j.pregunta, modo: j.modo, estado: j.valido ? 'aprobada' : `bloqueada (${j.categoria})` }, ...registro].slice(0, 20);
      setRegistro(nuevo);
      try { localStorage.setItem('registro_consultas', JSON.stringify(nuevo)); } catch { /* sin almacenamiento */ }
    } catch (e) { setError(String((e as Error).message)); } finally { setCargando(false); }
  };

  const filas = res ? res.filas.map((f) => Object.fromEntries(res.columnas.map((c, i) => [c, f[i]]))) : [];
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Preguntas predefinidas (funcionan sin clave de IA)</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {preguntas.map((q) => (
          <button key={q.id} onClick={() => consultar({ modo: 'predefinida', id: q.id })} className="rounded-full border border-white/15 px-2 py-1 text-left text-xs hover:bg-white/10">{q.pregunta}</button>
        ))}
      </div>
      {ia ? (
        <div className="mb-4 flex gap-2">
          <input value={libre} onChange={(e) => setLibre(e.target.value)} placeholder="Escriba su pregunta" className="flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm" />
          <button onClick={() => consultar({ modo: 'ia', pregunta: libre })} className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 shadow-[0_0_24px_rgba(167,139,250,0.45)] px-3 text-sm text-white">Preguntar con IA</button>
        </div>
      ) : (
        <p className="mb-4 rounded bg-white/5 p-3 text-xs text-slate-300">
          El modo de pregunta libre con IA está desactivado. Para activarlo, configure LLM_PROVEEDOR, LLM_MODELO y LLM_API_KEY en las variables de entorno de Vercel
          (la clave nunca va en el código). El SQL que proponga el modelo pasará por el mismo validador.
        </p>
      )}
      {cargando && <p className="text-sm text-slate-400">Consultando…</p>}
      {error && <p className="rounded bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {res && (
        <div className="space-y-2">
          <pre className="overflow-x-auto rounded bg-black/40 p-3 text-xs text-slate-100">{res.sql}</pre>
          <p className={`text-sm ${res.valido ? 'text-emerald-300' : 'text-red-700'}`}>Validación: {res.valido ? 'aprobada' : `bloqueada (${res.categoria}): ${res.motivo}`}</p>
          <Tabla filas={filas as any} />
        </div>
      )}
      {registro.length > 0 && (
        <div className="mt-6">
          <p className="mb-1 text-sm font-medium">Consultas de esta sesión</p>
          <Tabla filas={registro} />
        </div>
      )}
    </div>
  );
}
