import d from '@/public/data/plan.json';
import { Encabezado, Seccion, Tabla, Lectura, Supuesto } from '@/components/ui';
import Plan from '@/components/Plan';
import { num, soles } from '@/lib/formato';

export default function PaginaPlan() {
  const o = d.optimizacion;
  const restr = Object.entries(o.politica.restricciones_bruto).map(([r, ok]) => ({ restricción: r, 'política actual sin ajustar': ok ? 'cumple' : 'VIOLA' }));
  return (
    <div>
      <Encabezado imagen="/img/plan.webp" semana="Semana 11 · Optimización" titulo="¿Cómo repartimos tutorías y acompañamiento en noviembre?"
        pregunta="La API resuelve en vivo el modelo entero de PuLP del Colab y lo compara con la política actual." />

      <Seccion titulo="Calcular el plan">
        <Plan />
        <Supuesto>efecto del contacto y cambio de demanda son escenarios; horas, sesiones, costos y márgenes vienen de la tabla recursos.</Supuesto>
      </Seccion>

      <Seccion titulo="La política actual no cumple las reglas sin ajustes">
        <Tabla filas={restr} />
        <Lectura>
          La regla AA-R1 contacta a los primeros {num(o.parametros.n_politica)} elegibles por ID: {num(o.politica.sin_consentimiento)} no tienen consentimiento.
          El reparto AA-R2 cuesta {soles(o.politica.coste_bruto)} y pasa el presupuesto de {soles(o.parametros.pres_tut)}. Para compararla con justicia se quitan esos
          contactos y se reducen las sesiones en proporción (×{num(o.politica.factor_ajuste, 4)}).
        </Lectura>
      </Seccion>

      <Seccion titulo="Comparación en el escenario base (Colab)">
        <Tabla filas={o.comparacion} />
      </Seccion>

      <Seccion titulo="Uso de recursos, holguras y precios sombra">
        <Tabla filas={o.uso} />
        <Lectura>Holgura 0 significa restricción activa. Mandan el tope de 480 sesiones y las horas de Gestión e Idiomas; una sesión adicional vale unos S/ 16 según el precio sombra.</Lectura>
      </Seccion>

      <Seccion titulo="Sensibilidad (escenarios del Colab)">
        <Tabla filas={o.sensibilidad} columnas={['efecto', 'escenario', 'estado', 'mensajes', 'sesiones', 'n_DyA', 'n_GyL', 'n_IyC', 'sin_atender', 'margen_tutorias_4sem']} />
      </Seccion>
    </div>
  );
}
