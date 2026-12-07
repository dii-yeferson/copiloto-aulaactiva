import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Copiloto AulaActiva',
  description: 'Producto de datos del Grupo 5 (LC8): retención, demanda, plan, control, gobierno y consultas.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <div aria-hidden="true" className="fondo" />
        {children}
      </body>
    </html>
  );
}
