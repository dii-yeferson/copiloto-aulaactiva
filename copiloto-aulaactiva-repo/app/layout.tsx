import type { Metadata } from 'next';
import './globals.css';
import TopNav from '@/components/TopNav';

export const metadata: Metadata = {
  title: 'Copiloto AulaActiva',
  description: 'Producto de datos del Grupo 5 (LC8): retención, demanda, plan, control, gobierno y consultas.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@200;300;400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="text-slate-100">
        {/* Brillos de fondo (morado y dorado) */}
        <div aria-hidden="true" className="fondo-brillos" />
        <TopNav />
        <main className="relative mx-auto w-full max-w-7xl px-4 pb-16 pt-6 md:px-8">{children}</main>
        <footer className="relative mx-auto max-w-7xl px-4 pb-8 text-xs text-slate-500 md:px-8">Copiloto AulaActiva · Grupo 5 · TECSUP 2026-II · cifras del Colab del proyecto</footer>
      </body>
    </html>
  );
}
