'use client';
import datos from '@/public/data/suscriptores.json';
import { Tarjeta, Tabla, Lectura, FilaKpi } from '@/components/ui';
import Seccion from '@/components/Seccion';
import { Barras } from '@/components/graficos';
import { num, pct, soles } from '@/lib/formato';

export default function RiesgoBase({ conKpi = true }: { conKpi?: boolean }) {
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
    <div className="space-y-3">

      {conKpi && <FilaKpi>
        <Tarjeta titulo="Modelo elegido (en validación)" valor={ch.elegido} />
        <Tarjeta titulo="PR-AUC en prueba" valor={num(m.pr_auc, 3)} nota={`tasa base ${pct(m.tasa_base)}`} />
        <Tarjeta titulo="Contactos en prueba (umbral 0,17)" valor={num(m.contactos)} nota={`precisión ${pct(m.precision)} · recall ${pct(m.recall)}`} />
        <Tarjeta titulo="Sin consentimiento" valor={num(datos.sin_consentimiento.total)} nota={`${datos.sin_consentimiento.alto_riesgo} de alto riesgo: no se contactan`} />
      </FilaKpi>}

      <Seccion abierta={false} titulo="Modelo frente a la regla base (prueba final)">
        <Tabla filas={ch.final_prueba} />
        <Lectura>
          Con los mismos {m.contactos} contactos, el modelo acierta {m.aciertos_modelo} suscriptores que no renuevan y la regla sencilla {m.aciertos_regla_mismo_n}.
          La ventaja existe pero es modesta, por eso la recomendación es prudente.
        </Lectura>
      </Seccion>

      <Seccion abierta={false} titulo="Segmentos RFM de la cartera de noviembre">
        <Barras datos={ch.rfm} x="segmento" series={[{ clave: 'suscriptores_decision', nombre: 'suscriptores' }]} />
        <Barras datos={ch.rfm} x="segmento" series={[{ clave: 'churn_observado', nombre: 'no renovación observada (prueba)' }]} alto={220} />
        <Lectura>Los segmentos con estudio reciente y frecuente renuevan más; RFM no dice cuánto vale intervenir, por eso se combina con la probabilidad y el CLV.</Lectura>
      </Seccion>


      <Seccion abierta={false} titulo="20 suscriptores con mayor valor en riesgo">
        <Tabla filas={top} />
        <Lectura>El identificador está seudonimizado. Antes de contactar, una persona revisa la lista (Semana 13). Valor en riesgo total del top 20: {soles(top.reduce((a, b) => a + b['valor en riesgo (S/)'], 0))}.</Lectura>
      </Seccion>
    </div>
  );
}
