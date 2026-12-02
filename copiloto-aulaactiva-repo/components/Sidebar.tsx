'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PESTANAS } from '@/lib/pestanas';


export default function Sidebar() {
  const ruta = usePathname();
  return (
    <nav className="w-full shrink-0 border-b border-slate-200 bg-slate-900 text-slate-100 md:min-h-screen md:w-60 md:border-b-0">
      <div className="p-4">
        <p className="text-lg font-bold">Copiloto AulaActiva</p>
        <p className="text-xs text-slate-400">Grupo 5 · Plan de noviembre 2026</p>
      </div>
      <ul className="flex flex-wrap gap-1 px-2 pb-3 md:block">
        {PESTANAS.map((p) => (
          <li key={p.ruta}>
            <Link
              href={p.ruta}
              className={`block rounded px-3 py-2 text-sm ${ruta === p.ruta ? 'bg-blue-600 text-white' : 'hover:bg-slate-800'}`}
            >
              {p.nombre} <span className="text-xs text-slate-400">{p.semana}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
