import d from '@/public/data/demanda.json';
import { Encabezado, Tarjeta, Seccion, Tabla, Lectura, Supuesto } from '@/components/ui';
import Demanda from '@/components/Demanda';
import { num, pct, soles } from '@/lib/formato';

export default function PaginaDemanda() {
  const elegido = d.backtest.find((b) => b.metodo === d.metodo)!;
  const naive = d.backtest.find((b) => b.metodo === 'Naive')!;
  const total = d.plan.find((p) => p.area === 'Total');
  const ahorro = 1 - elegido['Costo prueba (S/)'] / naive['Costo prueba (S/)'];
  return (
    <div>
      <Encabezado semana="Semana 10 · Pronóstico" titulo="¿Cuántas tutorías pedirán en noviembre?"
        pregunta="Solicitudes semanales por área, comparación de modelos por costo y pronóstico del 2 al 29 de noviembre de 2026." />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tarjeta titulo="Modelo elegido" valor={d.metodo} nota="por costo en backtesting" />
        <Tarjeta titulo="Solicitudes esperadas (4 semanas)" valor={num(total?.solicitudes_pronosticadas_4sem)} nota={`${num(total?.horas_necesarias, 1)} h frente a 240 h`} />
        <Tarjeta titulo="Costo en prueba" valor={soles(elegido['Costo prueba (S/)'])} nota={`Naive ${soles(naive['Costo prueba (S/)'])} (−${pct(ahorro, 0)})`} />
        <Tarjeta titulo="Colchón elegido" valor={`${num(d.multiplicador, 1)} × MAE`} nota="calibrado antes de la prueba" />
      </div>

      <Seccion titulo="Historia y pronóstico por área">
        <Demanda historia={d.historia} semanasPlan={d.semanas_plan} planSemanal={d.plan_semanal} p10={d.rango.p10} p90={d.rango.p90} />
        <Lectura>
          En promedio el pronóstico elegido se equivoca en {num(elegido['MAE prueba final'], 1)} solicitudes por semana y área en la prueba
          (WAPE {pct(elegido['WAPE prueba final'])}). La banda naranja es el rango p10–p90 del backtesting: es un escenario, no una promesa.
        </Lectura>
      </Seccion>

      <Seccion titulo="Comparación de modelos (como en el LAB-D10)">
        <Tabla filas={d.backtest} />
        <Lectura>
          El modelo se elige por el costo en validación (1 % de tolerancia y desempate por MAE), no por la prueba. {d.metodo} cuesta {pct(ahorro, 0)} menos que el Naive en la prueba final.
        </Lectura>
        <Supuesto>faltar una sesión cuesta el margen perdido del área; sobrar una sesión cuesta el pago al tutor (tabla recursos).</Supuesto>
      </Seccion>

      <Seccion titulo="Política de colchón">
        <Tabla filas={d.colchon} />
        <Lectura>Añadir sesiones de colchón costaba más de lo que ahorraba en faltantes, por eso el multiplicador elegido es {num(d.multiplicador, 1)}.</Lectura>
      </Seccion>

      <Seccion titulo="Plan de demanda por área">
        <Tabla filas={d.plan} />
        <Tabla filas={d.censura} />
        <Lectura>Se pronostica lo solicitado, no lo atendido: en 2026 una parte de la demanda ya quedaba sin atender, y pronosticar lo atendido repetiría ese sesgo.</Lectura>
      </Seccion>
    </div>
  );
}
