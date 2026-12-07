# Copiloto AulaActiva

Aplicación de analítica para apoyar decisiones de renovación, tutorías y atención al estudiante en AulaActiva. Reúne los resultados del proyecto integrador en una experiencia pública y navegable: el equipo puede consultar indicadores, comparar escenarios y hacer preguntas sobre el conjunto de datos.

> **Alcance del análisis:** cifras del corte de noviembre de 2026, generadas por el Colab del proyecto. Las recomendaciones son apoyo para revisión humana; no ejecutan campañas ni cambian registros de estudiantes.

## Qué permite hacer

| Sección | Para qué sirve |
|---|---|
| Resumen ejecutivo | Presenta indicadores, la propuesta de tutorías y los principales límites del análisis. |
| Riesgo de renovación | Ordena suscriptores por riesgo y valor; permite explorar una campaña bajo distintos supuestos. |
| Demanda de tutorías | Compara el pronóstico con la demanda histórica y la capacidad disponible. |
| Planificación | Calcula la asignación de sesiones y mensajes para un escenario elegido. |
| Control del servicio | Muestra señales de solicitudes atípicas y tiempos de primera respuesta. |
| Gobierno y calidad | Documenta datos, linaje, controles, brechas y límites de uso. |
| Asistente de datos | Responde preguntas sociales y consulta los datos con SQL de solo lectura. Incluye dictado por voz y un historial guardado en el navegador. |

## Interfaz

Una sola página (`app/page.tsx` → `components/Dashboard.tsx`) con tres zonas: menú lateral (`MenuLateral`), barra superior
(`BarraSuperior`) con la vista activa y el asistente (`AgentChat`) a la derecha. La vista activa vive en el hash de la URL
(`/#resumen`, `/#riesgo`, `/#suscriptor/AA-xxxxx`, `/#asistente`, `/#plan`, `/#control`, `/#demanda`, `/#gobierno`); las rutas
antiguas (`/plan`, `/control`, …) redirigen a su vista. Stack visual: Tailwind CSS v4 (tokens en `@theme` de
`app/globals.css`), framer-motion y Recharts; iconos SVG propios en `components/Iconos.tsx`.

Presentación del proyecto: [`docs/PRESENTACION.md`](docs/PRESENTACION.md).

## Cómo leer las recomendaciones

- El plan base propone **480 sesiones en 240 horas**, con un gasto de tutorías de **S/ 11,740** frente a un límite de **S/ 12,000**.
- El modelo selecciona **132 mensajes** en el escenario de efecto supuesto de 0,02. El envío requiere revisión humana y un piloto con grupo de control.
- La proyección de cuatro semanas y el valor de retención a seis meses usan horizontes distintos; no se suman.
- Los gráficos y tablas presentan resultados del caso académico. No prueban que una intervención cause una renovación.

## Navegación y privacidad

La aplicación es de acceso público y no tiene inicio de sesión ni panel de administración. El historial del asistente se guarda localmente en el navegador de quien lo usa. El código del chat no envía ese historial a un panel compartido.

La clave de NVIDIA se usa exclusivamente en el servidor. Las preguntas libres pasan por la validación SQL de solo lectura antes de consultar DuckDB. Sin la clave de IA, las consultas predefinidas y los saludos y preguntas sobre el propósito de la aplicación siguen disponibles.

## Estructura del proyecto

```text
app/                    Rutas Next.js, estilos globales y endpoints de la interfaz
api/index.py            API FastAPI: consultas, respuestas y optimización PuLP
components/             Navegación, chat, gráficos y componentes visuales compartidos
data/                   Conjunto de datos local para la API
pipeline/               Utilidades para preparar el paquete de datos
public/data/            Datos de análisis que muestran las páginas
supabase/migrations/    Historial de cambios de esquema del proyecto AulaActiva
```

### Flujo de datos

1. El notebook `PMD2_G5_AulaActiva.ipynb` prepara y analiza los datos, valida modelos y genera los resultados del equipo.
2. `pipeline/separar_paquete.py` distribuye el paquete resultante entre `public/data/` y `data/`.
3. Next.js presenta las vistas y FastAPI atiende la optimización y las consultas. En el escenario base, la API reproduce los resultados guardados del Colab.

## Tecnologías

- **Interfaz:** Next.js 14, React 18, TypeScript y Tailwind CSS 3.
- **Gráficos:** Recharts.
- **API analítica:** FastAPI, DuckDB, PuLP y sqlglot.
- **Asistente:** NVIDIA NIM, configurado únicamente en el servidor.
- **Despliegue:** Vercel.
- **Sugerencias del chat:** Supabase del proyecto AulaActiva, si se configura la clave privada; si no, la API usa las preguntas predefinidas incluidas en el código.

## Ejecución local

Requisitos: Node.js, Python 3.12 y pip.

```bash
npm install
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
npm run dev
```

La interfaz queda disponible en `http://localhost:3000`; FastAPI se ejecuta en el puerto `8000` durante el desarrollo.

## Variables del servidor

Configúralas en el entorno de desarrollo local o en **Vercel → Project → Settings → Environment Variables**. No las pongas en código del navegador ni las subas a GitHub.

| Variable | Uso |
|---|---|
| `LLM_API_KEY` | Secreto de NVIDIA API Catalog para preguntas libres. |
| `LLM_PROVEEDOR` | `nvidia`; opcional porque NVIDIA es el valor predeterminado. |
| `LLM_MODELO` | ID de modelo NVIDIA habilitado en la cuenta; por defecto `z-ai/glm-5.3-flash`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Opcional. Permite a la API leer las sugerencias activas de la base dedicada de AulaActiva. Se usa en servidor; nunca debe llevar el prefijo `NEXT_PUBLIC_`. |

Después de cambiar variables en Vercel, vuelve a desplegar Production para que la función de API las reciba.

## Despliegue

1. Importa el repositorio `dii-yeferson/copiloto-aulaactiva` en Vercel o confirma que el proyecto existente apunte a él.
2. Añade las variables de servidor necesarias para el entorno Production.
3. Despliega la rama `main`. Los siguientes cambios publicados en esa rama generan un nuevo despliegue.
4. Revisa `/api/py/salud` para confirmar que la API responde y `/api/py/modo` para ver si la IA está configurada.

## Límites y uso responsable

- El efecto del contacto sobre la renovación (0; 0,02; 0,06) es un supuesto académico; necesita validación con un piloto.
- El modelo de renovación mejora solo modestamente la regla sencilla; su salida debe revisarse antes de cualquier contacto.
- Las auditorías por grupo tienen muestras pequeñas y sirven como señales para investigar, no como prueba concluyente.
- El asistente de lenguaje no fue evaluado como modelo predictivo del Colab; sus consultas de datos son de solo lectura.
