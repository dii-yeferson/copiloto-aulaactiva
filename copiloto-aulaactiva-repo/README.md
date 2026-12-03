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

## IA, panel privado y almacenamiento

La clave de NVIDIA solo se lee en el servidor. No hay formulario público para pegar claves. En **Vercel > Project >
Settings > Environment Variables**, añade los secretos y vuelve a desplegar:

- **LLM_API_KEY** = clave de NVIDIA API Catalog (**Secret**).
- **LLM_PROVEEDOR** = `nvidia` (Config; si se omite, el servidor asume NVIDIA).
- **LLM_MODELO** = `z-ai/glm-5.3-flash` (Config; opcional si se usa el modelo predeterminado).
- **SUPABASE_SERVICE_ROLE_KEY** = clave privada/secret key del proyecto Supabase **AulaActiva** (**Secret**). Solo se usa en rutas del servidor; nunca la publiques ni reutilices claves de otros proyectos.
- **ADMIN_EMAIL** = correo autorizado para iniciar sesión en administración (**Secret**).
- **ADMIN_PASSWORD** = una contraseña larga para el panel de administración (**Secret**).
- **ADMIN_SESSION_SECRET** = texto aleatorio de al menos 32 caracteres para firmar sesiones (**Secret**).

El panel de administración está en `/admin`, no aparece en la navegación pública y requiere el correo autorizado y la contraseña. La aplicación
solo conecta a `joounvcfnncpxlurnlbb` (AulaActiva), usando la clave privada del servidor. Sus tablas tienen RLS y no dan
acceso directo a usuarios anónimos o autenticados. El endpoint del servidor apunta al proyecto dedicado de AulaActiva.

El público puede usar las preguntas guardadas sin una clave NVIDIA. Las preguntas nuevas que se agreguen desde el panel
requieren que la IA esté disponible. En el chat, guardar preguntas es opcional: si la persona lo activa, el administrador
puede revisar esa pregunta y su respuesta durante un máximo de 30 días; no se guarda su nombre ni dirección IP.
El SQL generado por NVIDIA sigue pasando por el validador de solo lectura antes de ejecutarse.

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
