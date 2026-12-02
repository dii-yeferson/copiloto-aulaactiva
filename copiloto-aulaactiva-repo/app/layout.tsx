import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';

export const metadata: Metadata = {
  title: 'Copiloto AulaActiva',
  description: 'Producto de datos del Grupo 5 (LC8): retención, demanda, plan, control, gobierno y consultas.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="text-slate-900">
        <div className="flex flex-col md:flex-row">
          <Sidebar />
          <main className="mx-auto w-full max-w-6xl p-4 md:p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
