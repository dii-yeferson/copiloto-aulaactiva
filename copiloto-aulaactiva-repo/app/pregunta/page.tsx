import { redirect } from 'next/navigation';

// Las vistas ahora viven en el Dashboard; la ruta antigua lleva a su vista
export default function Redireccion() {
  redirect('/#asistente');
}
