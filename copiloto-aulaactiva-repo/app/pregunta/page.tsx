import { Encabezado } from '@/components/ui';
import Pregunta from '@/components/Pregunta';

export default function PaginaPregunta() {
  return (
    <div className="space-y-4">
      <Encabezado semana="Semana 14 · Consulta conversacional" titulo="Asistente de AulaActiva"
        pregunta="Explora cifras y políticas con lenguaje natural. La IA trabaja en modo de solo lectura y la clave permanece en el servidor." />
      <Pregunta />
    </div>
  );
}
