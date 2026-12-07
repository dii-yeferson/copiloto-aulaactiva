# Copiloto AulaActiva

**Producto de datos · Proyecto Integrador Final (LC8) · Analítica Empresarial Integrada · TECSUP 2026-II · Grupo 5**

App en línea: <https://copiloto-aulaactiva.vercel.app>

---

## 1. El problema

AulaActiva es una plataforma de cursos por suscripción con tutorías en tres áreas: **Datos y Analítica**, **Gestión y
Liderazgo** e **Idiomas y Comunicación**. Para noviembre de 2026 la gerencia necesita decidir:

1. **A quién acompañar** para que renueve su suscripción, con un presupuesto limitado de mensajes y llamadas.
2. **Cuántas tutorías programar** por área, con 240 horas, 480 sesiones y S/ 12,000 de presupuesto.
3. **Si el servicio está bajo control**: el tiempo de primera respuesta de Idiomas empeoró en 2026.

## 2. Qué hace el Copiloto

| Pregunta de negocio | Técnica (semana del curso) | Dónde se ve |
|---|---|---|
| ¿Quién puede no renovar y cuánto vale acompañarlo? | Regresión logística, umbral por costo, RFM y CLV (S9) | Resumen, Suscriptores en riesgo, Ficha del suscriptor |
| ¿Cuántas tutorías pedirán? | Regresión armónica elegida por costo en backtesting (S10) | Demanda de tutorías |
| ¿Cómo repartir sesiones y mensajes? | Programación entera con PuLP, resuelta en vivo (S11) | Plan de noviembre |
| ¿El servicio sigue bajo control? | Isolation Forest, carta p y carta X̄ (S12) | Control del servicio |
| ¿Podemos usar estos datos sin riesgo? | Ficha, linaje, calidad, auditoría por grupos, SHAP (S13) | Gobierno y calidad |
| ¿Puedo preguntar en lenguaje natural? | SQL de solo lectura validado con sqlglot, LLM opcional (S14) | Asistente de datos |

## 3. Cifras clave (escenario base del Colab)

| Indicador | Valor |
|---|---|
| Suscriptores en la base | 5,416 |
| Cartera de decisión con consentimiento | 1,057 |
| Suscriptores sobre el umbral de riesgo (0,17) | 114 |
| Demanda estimada de tutorías (4 semanas) | 609 solicitudes |
| Sesiones del plan óptimo | 480 (DyA 140 · GyL 180 · IyC 160) |
| Margen de tutorías | S/ 9,860 frente a S/ 9,058 de la política actual (+S/ 802) |
| Solicitudes sin atender | 129 frente a 142 |
| Mensajes de acompañamiento | 132, con revisión humana |

## 4. La interfaz

Una sola pantalla de tres zonas, en modo oscuro con paneles de vidrio:

- **Menú lateral** con ocho vistas en tres grupos (*Análisis*, *Asistente*, *Modelo*), contadores y opción de plegarse a
  solo iconos. En el celular se abre como cajón.
- **Barra superior** con el título de la vista, el periodo de los datos, un buscador de suscriptores (Ctrl K), el modelo
  con su umbral y el estado del LLM.
- **Asistente de datos** a la derecha (fijo en pantallas anchas, flotante en las demás), con historial guardado 24 h en
  el navegador, dictado por voz, lectura en voz alta y el detalle de cada consulta SQL.

Colores con significado: **verde** riesgo bajo (bajo la tasa base de 10 %), **dorado** riesgo medio, **rosa** riesgo
alto (desde el umbral 0,17) y **violeta** como acento.

## 5. Arquitectura

```
CSV del caso → DuckDB + 19 controles de calidad → Colab (modelos S9–S14)
             → paquete_app.json → public/data (vistas) + data/ (API)
Next.js (Vercel) ── /api/py ──> FastAPI (función Python): PuLP + consultas SQL validadas
```

- **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS v4, framer-motion y Recharts.
- **API:** FastAPI con PuLP, DuckDB y sqlglot. Las pruebas (`pytest api/tests`) confirman que el plan reproduce el Colab.
- **IA:** proveedor configurable por variables de entorno; la clave nunca sale del servidor.

## 6. Límites y siguientes pasos

- El efecto del contacto (0; 0,02; 0,06) es un supuesto del enunciado: hace falta un **piloto con grupo de control**.
- La ventaja del modelo sobre la regla simple es moderada (PR-AUC 0,259; tasa base 10 %).
- Retención (6 meses) y tutorías (4 semanas) son horizontes distintos y no se suman.
- Las brechas por grupo tienen muestras pequeñas: se revisan como señales, no como prueba de sesgo.

## 7. Equipo

Joel Ronald Niño de Guzmán Rodríguez · Renzo Espinoza Tuesta · Diego Yeferson Quispe Huamani
