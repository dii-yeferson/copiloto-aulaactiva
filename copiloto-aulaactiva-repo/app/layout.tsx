import type { Metadata } from 'next';
import './globals.css';
import AppShell from '@/components/AppShell';

export const metadata: Metadata = {
  title: { default: 'AulaActiva · Copiloto de decisiones', template: '%s · AulaActiva' },
  description: 'Explora el riesgo de renovación, la demanda de tutorías y la planificación del servicio AulaActiva.',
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
      <body className="text-slate-100"><AppShell>{children}</AppShell></body>
    </html>
  );
}
