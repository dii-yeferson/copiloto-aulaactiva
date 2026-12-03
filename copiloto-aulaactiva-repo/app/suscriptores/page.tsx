import datos from '@/public/data/suscriptores.json';
import { Encabezado, Tarjeta, Seccion, Tabla, Lectura } from '@/components/ui';
import Simulador from '@/components/Simulador';
import { Barras } from '@/components/graficos';
import { num, pct, soles } from '@/lib/formato';

export default function Suscriptores() {
  const ch = datos.churn;
  const m = ch.metricas_prueba;
  // Los 20 suscriptores con mayor valor en riesgo (probabilidad × CLV); solo datos seudonimizados
  const top = [...datos.cartera]
    .map((s) => ({ ...s, valor_en_riesgo: s.p_churn * s.clv6 }))
    .sort((a, b) => b.valor_en_riesgo - a.valor_en_riesgo)
    .slice(0, 20)
    .map((s) => ({ id: s.id_cliente, segmento: s.segmento, 'segmento RFM': s.segmento_rfm, 'prob. no renovar': s.p_churn,
      'CLV 6 meses (S/)': s.clv6, 'valor en riesgo (S/)': s.valor_en_riesgo, razones: s.razones }));

  return (
    <div>
      <Encabezado imagen="/img/suscriptores.webp" semana="Semana 9 · Analítica de clientes" titulo="¿Qué suscriptores están en riesgo y cuánto vale acompañarlos?"
        pregunta="Probabilidad de no renovar en noviembre, valor a seis meses y simulador de la campaña de acompañamiento." />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tarjeta titulo="Modelo elegido (en validación)" valor={ch.elegido} />
        <Tarjeta titulo="PR-AUC en prueba" valor={num(m.pr_auc, 3)} nota={`tasa base ${pct(m.tasa_base)}`} />
        <Tarjeta titulo="Contactos en prueba (umbral 0,17)" valor={num(m.contactos)} nota={`precisión ${pct(m.precision)} · recall ${pct(m.recall)}`} />
        <Tarjeta titulo="Sin consentimiento" valor={num(datos.sin_consentimiento.total)} nota={`${datos.sin_consentimiento.alto_riesgo} de alto riesgo: no se contactan`} />
      </div>

      <Seccion titulo="Modelo frente a la regla base (prueba final)">
        <Tabla filas={ch.final_prueba} />
        <Lectura>
          Con los mismos {m.contactos} contactos, el modelo acierta {m.aciertos_modelo} suscriptores que no renuevan y la regla sencilla {m.aciertos_regla_mismo_n}.
          La ventaja existe pero es modesta, por eso la recomendación es prudente.
        </Lectura>
      </Seccion>

      <Seccion titulo="Segmentos RFM de la cartera de noviembre">
        <Barras datos={ch.rfm} x="segmento" series={[{ clave: 'suscriptores_decision', nombre: 'suscriptores' }]} />
        <Barras datos={ch.rfm} x="segmento" series={[{ clave: 'churn_observado', nombre: 'no renovación observada (prueba)' }]} alto={220} />
        <Lectura>Los segmentos con estudio reciente y frecuente renuevan más; RFM no dice cuánto vale intervenir, por eso se combina con la probabilidad y el CLV.</Lectura>
      </Seccion>

      <Seccion titulo="Simulador de la campaña de acompañamiento">
        <Simulador cartera={datos.cartera} umbralColab={ch.umbral} />
      </Seccion>

      <Seccion titulo="20 suscriptores con mayor valor en riesgo">
        <Tabla filas={top} />
        <Lectura>El identificador está seudonimizado. Antes de contactar, una persona revisa la lista (Semana 13). Valor en riesgo total del top 20: {soles(top.reduce((a, b) => a + b['valor en riesgo (S/)'], 0))}.</Lectura>
      </Seccion>
    </div>
  );
}
