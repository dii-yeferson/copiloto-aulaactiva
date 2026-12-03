# Copiloto AulaActiva · Grupo 5 (LC8)

Producto de datos del Proyecto Integrador Final (Analítica Empresarial Integrada, TECSUP 2026-II), construido sobre el
patrón del LAB-D15: interfaz **Next.js** y API **FastAPI**, publicados en **Vercel**.

Integrantes: Joel Ronald Niño de Guzmán Rodríguez, Renzo Espinoza Tuesta, Diego Yeferson Quispe Huamani.

## Pestañas

| Pestaña | Pregunta de negocio | Semana |
|---|---|---|
| Inicio | ¿Cómo va AulaActiva y qué hacemos en noviembre? Indicadores y resumen para gerencia | 15 |
| Suscriptores en riesgo | ¿Quién puede no renovar y cuánto vale acompañarlo? Simulador de campaña | 9 |
| Demanda de tutorías | ¿Cuántas tutorías pedirán por área? Modelos comparados por costo | 10 |
| Plan de noviembre | ¿Cómo repartir sesiones y mensajes? PuLP resuelto en vivo por la API | 11 |
| Control del servicio | ¿El tiempo de primera respuesta sigue bajo control? Isolation Forest, carta p, carta X̄ | 12 |
| Gobierno | Ficha, linaje, calidad, auditoría por grupos, SHAP, checklist y hallazgos | 13 |
| Pregúntale a tus datos | Preguntas convertidas en SQL de solo lectura validado con sqlglot | 14 |

## Arquitectura

1. **Pipeline:** el Colab `PMD2_G5_AulaActiva.ipynb` descarga los datos, controla la calidad, entrena los modelos y escribe
   `salidas/` (`paquete_app.json`, `cifras_clave.json`, `caso5_aulaactiva.duckdb`). Se ejecuta una sola vez.
2. **Datos del producto:** `python pipeline/separar_paquete.py RUTA/salidas` reparte el paquete en `public/data/` (lo que
   muestran las páginas) y `data/` (lo que usa la API).
3. **Frontend:** páginas en `app/`, gráficos con Recharts.
4. **API:** `api/index.py` resuelve el plan de noviembre con PuLP y atiende las consultas SQL. En el escenario base reproduce
   las cifras del Colab (lo comprueba `api/tests/test_optimizar.py`).

## Ejecutar en local

```bash
npm install
python -m venv .venv && source .venv/bin/activate   # en Windows: .venv\Scripts\activate
pip install -r requirements.txt pytest
npm run dev          # Next.js en http://localhost:3000 y FastAPI en el puerto 8000
pytest api/tests     # pruebas del plan y del validador
```

## Modo IA (opcional)

Sin clave, el producto funciona con las preguntas predefinidas. Para probar preguntas libres con una clave propia,
pulsa **Configurar NVIDIA**; la clave solo vive en la memoria de esa página y se envía al servidor al consultar.

Para que **todos los visitantes** usen una clave compartida, el administrador del proyecto debe añadir estas variables
en **Vercel > Project > Settings > Environment Variables** y redeplegar:

- **LLM_PROVEEDOR** = **nvidia** (tipo Config)
- **LLM_MODELO** = **z-ai/glm-5.3-flash** (tipo Config; se puede cambiar por otro modelo habilitado en NVIDIA)
- **LLM_API_KEY** = la clave de NVIDIA API Catalog (tipo Secret; nunca se sube a GitHub)

Selecciona el entorno **Production** para el sitio público. La clave compartida queda en el servidor y los visitantes no
tienen que pegarla. Sus consultas consumen el uso asociado a la cuenta NVIDIA de esa clave, así que revisa los límites
y las condiciones de uso antes de abrir el acceso a todos. El SQL generado por NVIDIA sigue pasando por el validador de
solo lectura antes de ejecutarse.

## Desplegar en Vercel

1. Subir esta carpeta a un repositorio de GitHub.
2. En vercel.com: *Add New > Project*, importar el repositorio y pulsar *Deploy* (Vercel detecta Next.js y la función de Python).
3. Cada cambio que se sube a GitHub publica una nueva versión.

## Supuestos y limitaciones

- El efecto del contacto sobre la renovación (0; 0,02; 0,06) viene del enunciado y no está demostrado: se necesita un piloto con grupo de control.
- Horas, sesiones, costos y márgenes vienen de la tabla `recursos` del caso.
- Retención (6 meses) y tutorías (4 semanas) se reportan por separado y no se suman.
- Las auditorías por grupo tienen muestras pequeñas: se leen como señales para revisar, no como prueba de ausencia de sesgo.

## Uso de IA declarado

Se usó un asistente de IA como apoyo para adaptar el kit del LAB-D15 a los datos de AulaActiva (estructura del proyecto,
páginas y API). Todas las cifras salen del Colab del equipo; el equipo verificó que la app reproduce el escenario base,
que las pruebas pasan y que no hay claves en el repositorio.
