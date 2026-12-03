import { Encabezado } from '@/components/ui';
import Pregunta from '@/components/Pregunta';

export default function PaginaPregunta() {
  return (
    <div className="space-y-4">
      <Encabezado semana="Semana 14 · Asistente analítico" titulo="Pregúntale a tus datos"
        pregunta="Conversa con los datos de AulaActiva." />
      <Pregunta />
    </div>
  );
}
