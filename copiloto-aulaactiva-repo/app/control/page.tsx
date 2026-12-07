import d from '@/public/data/control.json';
import { Encabezado, Tarjeta, Seccion, Tabla, Lectura, Supuesto } from '@/components/ui';
import Control from '@/components/Control';
import { num } from '@/lib/formato';

export default function PaginaControl() {
  const idiomas = d.episodios.filter((e) => e.area === 'Idiomas y Comunicación');
  const senalesP = d.carta_p.filter((f) => f.fase === 'seguimiento' && f.fuera);
  const episodios = [...d.episodios].sort((a, b) => b.score_max - a.score_max).slice(0, 10)
    .map((e) => ({ área: e.area, inicio: e.inicio, fin: e.fin, solicitudes: e.solicitudes, 'puntuación máx.': e.score_max, 'minutos máx.': e.minutos_max, 'revisable hoy': e.revisable }));
  return (
    <div>
      <Encabezado semana="Semana 12 · Control de procesos y anomalías" titulo="¿El servicio de tutorías sigue bajo control?"
        pregunta="Isolation Forest sobre el tiempo de primera respuesta, carta p de alertas, episodios para revisar y carta X̄." />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tarjeta titulo="Solicitudes en alerta (2026)" valor={num(d.n_extremos)} nota="sobre el percentil 99 de 2025" />
        <Tarjeta titulo="Episodios para revisar" valor={num(d.episodios.length)} nota={`${idiomas.length} en Idiomas y Comunicación`} />
        <Tarjeta titulo="Semanas con señal en la carta p" valor={num(senalesP.length)} nota={senalesP.map((s) => s.area.split(' ')[0]).join(', ')} />
        <Tarjeta titulo="Meta de primera respuesta" valor={`${num(d.meta_min)} min`} />
      </div>

      <Seccion titulo="Señales y tiempos de respuesta" defaultOpen>
        <Control cartaP={d.carta_p} cartaX={d.resultado} meta={d.meta_min} />
        <Lectura>
          Idiomas y Comunicación da señal en ambas cartas desde mediados de 2026: más solicitudes atípicas y un tiempo medio mayor que en 2025.
          Que una semana pase la meta (especificación) y que el proceso esté fuera de control son cosas distintas; en Idiomas coinciden.
        </Lectura>
        <Supuesto>la carta p usa subgrupos semanales (unas 30 solicitudes por área) en lugar de diarios, para que cada punto tenga suficientes casos.</Supuesto>
      </Seccion>

      <Seccion titulo="Episodios para revisión humana">
        <Tabla filas={episodios} />
        <Lectura>Un episodio agrupa las alertas de la misma área separadas por 24 h o menos. Con capacidad de 1 revisión por día se empieza por el de mayor puntuación.</Lectura>
        <Supuesto>la capacidad de 1 episodio por día es un supuesto académico, como en el LAB-D12.</Supuesto>
      </Seccion>

      <Seccion titulo="Sensibilidad del umbral">
        <Tabla filas={d.sensibilidad_if} />
        <Lectura>Con el percentil 98 la cola se duplica; con el 99,5 casi desaparece. El 99 equilibra alertas útiles y carga de revisión.</Lectura>
      </Seccion>

      <Seccion titulo="Protocolo: quién actúa y cuándo">
        <Tabla filas={d.protocolo} />
        <Tabla filas={d.anomalias_actividad} />
      </Seccion>
    </div>
  );
}
