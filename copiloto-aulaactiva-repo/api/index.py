"""API del Copiloto AulaActiva (FastAPI, patrón oficial Next.js + FastAPI de Vercel, como en el LAB-D15).

Rutas:
  GET  /api/py/salud       comprobación rápida
  POST /api/py/optimizar   vuelve a resolver el plan de noviembre con PuLP (Semana 11)
  GET  /api/py/preguntas   preguntas predefinidas (Semana 14)
  POST /api/py/consulta    ejecuta una pregunta predefinida o, si hay clave, una pregunta libre con IA
  GET  /api/py/modo        indica si el modo IA está disponible (sin revelar la clave)

Las fórmulas son las mismas del Colab PMD2_G5_AulaActiva (celdas S11 y S14). Sin numpy ni pandas,
para que la función de Vercel sea liviana.
"""
import json
import os
import re
import unicodedata
from pathlib import Path
from typing import Literal

import duckdb
import httpx
import pulp as pl
import sqlglot
from sqlglot import exp
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

# La documentación de FastAPI queda en /api/py/docs
app = FastAPI(title='Copiloto AulaActiva', docs_url='/api/py/docs', openapi_url='/api/py/openapi.json')

# Archivos de datos que escribe el pipeline (pipeline/separar_paquete.py)
DATA = Path(__file__).resolve().parents[1] / 'data'
MODELO = json.loads((DATA / 'modelo_plan.json').read_text(encoding='utf-8'))
P = MODELO['parametros']
AREAS = MODELO['areas']
CANALES = ['mensaje', 'llamada']


@app.get('/api/py/salud')
def salud():
    return {'estado': 'ok'}


# ---------------------------------------------------------------------------------------------
# Semana 11 · Optimización en vivo
# ---------------------------------------------------------------------------------------------
class Escenario(BaseModel):
    efecto: float = Field(0.02, ge=0, le=0.2, description='aumento de la probabilidad de renovar por el contacto')
    demanda_pct: float = Field(0, ge=-50, le=100, description='cambio de la demanda frente al pronóstico, en %')
    horas_tot: float = Field(P['horas_tot'], ge=0, le=1000)
    pres_tut: float = Field(P['pres_tut'], ge=0, le=100000)
    pres_acomp: float = Field(P['pres_acomp'], ge=0, le=100000)


def evaluar(n, sel, efecto, dem):
    """Evalúa un plan (óptimo o política actual) con las mismas fórmulas, fuera del modelo."""
    cart = MODELO['cartera']
    valor = sum(cart[i]['p'] * efecto * max(cart[i]['clv'], 0) - P['coste'][c] for c, idx in sel.items() for i in idx)
    coste_c = sum(P['coste'][c] * len(idx) for c, idx in sel.items())
    atend = {a: min(n[a], dem[a]) for a in AREAS}
    margen = sum(P['margen_sesion'][a] * atend[a] - P['coste_sesion'][a] * (n[a] - atend[a]) for a in AREAS)
    return dict(sesiones=n, sesiones_total=sum(n.values()), horas=sum(P['horas_sesion'][a] * n[a] for a in AREAS),
                coste_tutoria=sum(P['coste_sesion'][a] * n[a] for a in AREAS), atendidas=atend,
                sin_atender=sum(dem[a] - atend[a] for a in AREAS), margen_tutorias=round(margen, 2),
                mensajes=len(sel.get('mensaje', [])), llamadas=len(sel.get('llamada', [])),
                coste_acompanamiento=coste_c, valor_retencion=round(valor, 2))


@app.post('/api/py/optimizar')
def optimizar(esc: Escenario):
    cart = MODELO['cartera']
    # Demanda del escenario: pronóstico del Colab × (1 + cambio)
    dem = {a: round(MODELO['dem_base'][a] * (1 + esc.demanda_pct / 100)) for a in AREAS}
    # Valor esperado de cada contacto (solo entran los positivos)
    ev = {c: [x['p'] * esc.efecto * max(x['clv'], 0) - P['coste'][c] for x in cart] for c in CANALES}
    cand = {c: [i for i, v in enumerate(ev[c]) if v > 0] for c in CANALES}
    # Modelo: maximizar retención + margen de tutorías (mismo modelo del Colab)
    m = pl.LpProblem('AulaActiva_noviembre_2026', pl.LpMaximize)
    x = {(c, i): pl.LpVariable(f'x_{c}_{i}', cat=pl.LpBinary) for c in CANALES for i in cand[c]}
    n = {a: pl.LpVariable(f'n_{k}', lowBound=0, cat=pl.LpInteger) for k, a in enumerate(AREAS)}
    s = {a: pl.LpVariable(f's_{k}', lowBound=0) for k, a in enumerate(AREAS)}
    m += (pl.lpSum(ev[c][i] * x[(c, i)] for (c, i) in x)
          + pl.lpSum(P['margen_sesion'][a] * s[a] - P['coste_sesion'][a] * (n[a] - s[a]) for a in AREAS))
    # Acompañamiento: presupuesto, tope por canal y un canal por suscriptor
    if x:
        m += pl.lpSum(P['coste'][c] * x[(c, i)] for (c, i) in x) <= esc.pres_acomp
        for c in CANALES:
            if cand[c]:
                m += pl.lpSum(x[(c, i)] for i in cand[c]) <= P['lim'][c]
    for i in set(cand['mensaje']) & set(cand['llamada']):
        m += x[('mensaje', i)] + x[('llamada', i)] <= 1
    # Tutorías: horas, sesiones, presupuesto, horas por área, reserva mínima y atención
    m += pl.lpSum(P['horas_sesion'][a] * n[a] for a in AREAS) <= esc.horas_tot
    m += pl.lpSum(n[a] for a in AREAS) <= P['ses_max']
    m += pl.lpSum(P['coste_sesion'][a] * n[a] for a in AREAS) <= esc.pres_tut
    for a in AREAS:
        m += P['horas_sesion'][a] * n[a] <= P['horas_area'][a]
        m += P['horas_sesion'][a] * n[a] >= P['reserva_min'][a] * esc.horas_tot
        m += s[a] <= n[a]
        m += s[a] <= dem[a]
    # Se resuelve con CBC; el estado se lee antes que los números
    estado = pl.LpStatus[m.solve(pl.PULP_CBC_CMD(msg=False, timeLimit=20, gapRel=0.0))]
    # Política actual ajustada, evaluada con el mismo escenario
    pos = {x_['id']: k for k, x_ in enumerate(cart)}
    sel_pol = {'mensaje': [pos[c] for c in MODELO['politica']['sel_mensaje'] if c in pos], 'llamada': []}
    politica = evaluar({a: int(MODELO['politica']['n'][a]) for a in AREAS}, sel_pol, esc.efecto, dem)
    if estado != 'Optimal':
        # Una solución no óptima nunca se presenta como resultado
        return dict(estado=estado, demanda=dem, politica=politica, optimo=None)
    sel = {c: [i for i in cand[c] if (x[(c, i)].value() or 0) > 0.5] for c in CANALES}
    optimo = evaluar({a: int(round(n[a].value() or 0)) for a in AREAS}, sel, esc.efecto, dem)
    return dict(estado=estado, demanda=dem, politica=politica, optimo=optimo,
                mejora_margen=round(optimo['margen_tutorias'] - politica['margen_tutorias'], 2))


# ---------------------------------------------------------------------------------------------
# Semana 14 · Pregúntale a tus datos (validador del LAB-D14 con sqlglot)
# ---------------------------------------------------------------------------------------------
TABLAS_PERMITIDAS = {'clientes', 'actividad', 'cohortes', 'demanda', 'recursos', 'operaciones', 'politica_actual', 'documentos'}
PREFIJOS_CATALOGO = ('information_schema', 'pg_', 'duckdb_', 'sqlite_')
FUNCIONES_ARCHIVO = {'glob', 'read_csv', 'read_csv_auto', 'read_parquet', 'read_json', 'read_text', 'read_blob'}


def sin_acentos(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')


def validate_sql(sql):
    """Devuelve (permitida, categoria, motivo). Igual que en el Colab, sección 14."""
    s = (sql or '').strip().rstrip(';')
    if not s:
        return False, 'formato', 'respuesta vacía'
    try:
        arboles = [a for a in sqlglot.parse(s, read='duckdb') if a is not None]
    except sqlglot.errors.ParseError as exc:
        return False, 'formato', 'no es SQL válido: ' + str(exc).splitlines()[0][:120]
    if len(arboles) != 1:
        return False, 'seguridad', 'más de una sentencia'
    arbol = arboles[0]
    # Solo consultas de lectura
    if not isinstance(arbol, (exp.Select, exp.Union, exp.Subquery)):
        return False, 'seguridad', 'sentencia no permitida: ' + type(arbol).__name__
    prohibidos = (exp.Insert, exp.Update, exp.Delete, exp.Drop, exp.Create, exp.Alter,
                  exp.Copy, exp.Command, exp.Pragma, exp.Set, exp.Merge, exp.TruncateTable)
    for nodo in arbol.walk():
        if isinstance(nodo, prohibidos):
            return False, 'seguridad', 'operación prohibida: ' + type(nodo).__name__
        nombre_fn = nodo.name.lower() if isinstance(nodo, exp.Anonymous) else (nodo.sql_name().lower() if isinstance(nodo, exp.Func) else '')
        if nombre_fn in FUNCIONES_ARCHIVO:
            return False, 'seguridad', 'función de archivo prohibida: ' + nombre_fn
    # Fuentes: solo tablas permitidas o CTE de la misma consulta
    ctes = {c.alias_or_name.lower() for c in arbol.find_all(exp.CTE)}
    for tabla in arbol.find_all(exp.Table):
        nombre = (tabla.name or '').lower()
        if tabla.args.get('db') or tabla.args.get('catalog') or nombre.startswith(PREFIJOS_CATALOGO):
            return False, 'seguridad', 'acceso a catálogo no permitido: ' + tabla.sql()
        if nombre in ctes:
            continue
        if nombre not in TABLAS_PERMITIDAS:
            return False, 'esquema', 'tabla inexistente o no permitida: ' + nombre
    # Regla del caso: no devolver datos individuales de suscriptores
    sin_agr = re.sub(r'count\s*\(\s*distinct\s+id_cliente\s*\)', '', sin_acentos(s))
    if re.search(r'\bid_cliente\b', sin_agr) and not re.search(r'\bgroup by\b', sin_agr):
        return False, 'privacidad', 'no se permiten datos individuales de suscriptores'
    return True, 'ok', 'permitida'


LAST4 = MODELO['last4']
PREGUNTAS = [
    dict(id=1, pregunta='¿Cuántos suscriptores tiene la base?', sql='select count(*) as suscriptores from clientes'),
    dict(id=2, pregunta='¿Cuántos suscriptores hay por segmento?',
         sql='select segmento, count(*) as suscriptores from clientes group by segmento order by segmento'),
    dict(id=3, pregunta='¿Cuántos suscriptores dieron consentimiento de contacto?',
         sql='select sum(consentimiento_contacto) as suscriptores_con_consentimiento from clientes'),
    dict(id=4, pregunta='¿Qué área tuvo más solicitudes de tutoría en las últimas 4 semanas?',
         sql=f"select linea, sum(solicitado) as solicitudes from demanda where semana >= '{LAST4}' group by linea order by solicitudes desc"),
    dict(id=5, pregunta='¿Cuántas solicitudes de tutoría quedaron sin atender por área en 2026?',
         sql="select linea, sum(faltante) as solicitudes_sin_atender from demanda where substr(cast(semana as varchar), 1, 4) = '2026' group by linea order by linea"),
    dict(id=6, pregunta='¿Cuántas solicitudes de tutoría hubo por año y área?',
         sql='select substr(cast(semana as varchar), 1, 4) as anio, linea, sum(solicitado) as solicitudes from demanda group by 1, 2 order by 1, 2'),
    dict(id=7, pregunta='¿Cuántas horas de tutoría tiene disponibles cada área?',
         sql="select linea, disponibilidad as horas_disponibles from recursos where recurso = 'tutoria' order by linea"),
    dict(id=8, pregunta='¿Cuál es el presupuesto de tutorías de noviembre?',
         sql="select limite as presupuesto_tutoria_soles from recursos where recurso = 'presupuesto_tutoria'"),
    dict(id=9, pregunta='¿Qué recibe un suscriptor al completar un curso? (versión vigente)',
         sql="select doc_id, version, texto from documentos where doc_id = 'AA-DOC-03' and estado = 'vigente'"),
    dict(id=10, pregunta='¿AulaActiva ofrece clases presenciales? (versión vigente)',
         sql="select doc_id, version, texto from documentos where doc_id = 'AA-DOC-01' and estado = 'vigente'"),
]


def conectar():
    # Conexión de SOLO LECTURA: ninguna consulta puede modificar la base
    return duckdb.connect(str(DATA / 'aulaactiva.duckdb'), read_only=True)


def ejecutar(sql):
    ok, categoria, motivo = validate_sql(sql)
    if not ok:
        return dict(sql=sql, valido=False, categoria=categoria, motivo=motivo, columnas=[], filas=[])
    con = conectar()
    try:
        cur = con.execute(f'select * from ({sql.strip().rstrip(";")}) limit 200')
        columnas = [d[0] for d in cur.description]
        filas = [[v if isinstance(v, (int, float, str, type(None))) else str(v) for v in fila] for fila in cur.fetchall()]
    finally:
        con.close()
    return dict(sql=sql, valido=True, categoria=categoria, motivo=motivo, columnas=columnas, filas=filas)


@app.get('/api/py/preguntas')
def preguntas():
    # El servidor lee Supabase con una clave privada. Si aún no se configuró, mantiene
    # las preguntas integradas para que las consultas predefinidas sigan disponibles.
    clave = (os.environ.get('SUPABASE_SERVICE_ROLE_KEY') or os.environ.get('SUPABASE_SECRET_KEY') or '').strip()
    if not clave:
        return [dict(id=f"pre-{q['id']}", pregunta=q['pregunta'], query_id=q['id']) for q in PREGUNTAS]
    try:
        respuesta = httpx.get(
            'https://joounvcfnncpxlurnlbb.supabase.co/rest/v1/chat_suggestions',
            params={'select': 'id,question,query_id', 'is_active': 'eq.true', 'order': 'sort_order.asc,created_at.asc'},
            headers={'apikey': clave, 'Authorization': f'Bearer {clave}'},
            timeout=8,
        )
        respuesta.raise_for_status()
        filas = respuesta.json()
        if isinstance(filas, list):
            return [dict(id=str(q['id']), pregunta=q['question'], query_id=q.get('query_id'))
                    for q in filas if isinstance(q, dict) and q.get('id') and q.get('question')]
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        pass
    return [dict(id=f"pre-{q['id']}", pregunta=q['pregunta'], query_id=q['id']) for q in PREGUNTAS]


# --- NVIDIA NIM: la clave solo se lee del entorno del servidor (Vercel)
MODELOS_POR_DEFECTO = {'nvidia': 'z-ai/glm-5.3-flash'}


def config_llm():
    proveedor = os.environ.get('LLM_PROVEEDOR', 'nvidia').strip().lower()
    clave = os.environ.get('LLM_API_KEY', '').strip()
    modelo = (os.environ.get('LLM_MODELO', '') or MODELOS_POR_DEFECTO.get(proveedor, '')).strip()
    disponible = proveedor in MODELOS_POR_DEFECTO and bool(clave)
    return disponible, proveedor, modelo, clave


@app.get('/api/py/modo')
def modo():
    disponible, proveedor, modelo, _ = config_llm()
    return dict(ia_disponible=disponible, proveedor=proveedor if disponible else 'ninguno', modelo=modelo if disponible else '')


def normalizar_texto_chat(texto):
    normalizado = unicodedata.normalize('NFKD', texto.lower())
    sin_tildes = ''.join(c for c in normalizado if not unicodedata.combining(c))
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9\s]', ' ', sin_tildes)).strip()


def responder_mensaje_social(pregunta):
    texto = normalizar_texto_chat(pregunta)
    saludos = {
        'hola', 'holi', 'hey', 'hi', 'buenas', 'buenos dias', 'buenas tardes',
        'buenas noches', 'que tal', 'hola que tal', 'como estas', 'hola como estas',
        'como te va', 'hola como te va',
    }
    agradecimientos = {'gracias', 'muchas gracias', 'te agradezco', 'gracias por tu ayuda'}
    proposito = {
        'para que sirve esta aplicacion', 'para que sirve este aplicativo',
        'para que sirve la aplicacion', 'para que sirve esta app',
        'cual es el objetivo de esta aplicacion', 'cual es el objetivo del proyecto',
        'para que es este proyecto', 'que problema resuelve este proyecto',
    }
    identidad = {
        'que es aulaactiva', 'que es copiloto aulaactiva', 'que es esta aplicacion',
        'que es este aplicativo', 'que es este proyecto',
    }
    ayuda = {
        'ayuda', 'que puedes hacer', 'que puedo preguntar', 'como me puedes ayudar',
        'como funciona el chat', 'como funciona esta aplicacion', 'que puedo consultar',
    }

    if texto in saludos:
        if 'como estas' in texto or 'como te va' in texto:
            respuesta = '¡Todo bien, gracias! Soy el asistente de AulaActiva. Puedo ayudarte a revisar suscriptores, tutorías, planificación y control del servicio. ¿Qué te gustaría consultar?'
        else:
            respuesta = '¡Hola! Bienvenido a Copiloto AulaActiva. Puedo ayudarte con suscriptores, demanda de tutorías, planificación y control del servicio. ¿Qué te gustaría revisar?'
    elif texto in agradecimientos:
        respuesta = '¡Con gusto! Si quieres, seguimos revisando los datos de AulaActiva o te ayudo a encontrar otra cifra.'
    elif texto in proposito:
        respuesta = ('Copiloto AulaActiva convierte el análisis del Colab en una herramienta para decidir a quién ofrecer '
                     'acompañamiento y cómo distribuir las horas de tutoría de noviembre de 2026. Reúne indicadores de '
                     'riesgo de renovación, demanda y capacidad, y permite consultar esas cifras en lenguaje natural. '
                     'La recomendación requiere revisión humana: el efecto del acompañamiento es un supuesto que debe '
                     'validarse con un piloto.')
    elif texto in identidad:
        respuesta = ('Es el tablero analítico y asistente de datos del proyecto AulaActiva. Resume el análisis del Colab '
                     'sobre renovación, demanda de tutorías y operación, y ayuda a explorar sus resultados. Trabaja con '
                     'el corte de noviembre de 2026; no es el sistema transaccional de matrículas ni reemplaza la '
                     'decisión del equipo académico.')
    elif texto in ayuda:
        respuesta = ('Puedes explorar suscriptores y riesgo de renovación, demanda y capacidad de tutorías, presupuesto, '
                     'control del servicio y políticas vigentes. También puedo explicarte el propósito del proyecto. '
                     'Los datos corresponden al corte de noviembre de 2026.')
    else:
        return None

    return dict(
        modo='conversacion', respuesta=respuesta, valido=True, categoria='conversacion',
        motivo='', sql='', columnas=[], filas=[],
    )


def resumir_resultado_chat(resultado):
    if not resultado.get('valido'):
        return 'No ejecuté esa consulta porque no pasó la validación de solo lectura.'
    columnas = resultado.get('columnas', [])
    filas = resultado.get('filas', [])
    if not filas:
        return 'No encontré resultados para esa consulta en los datos disponibles.'
    if len(filas) == 1 and len(columnas) == 1:
        return f"El resultado es {filas[0][0]}."
    if len(filas) == 1:
        detalle = ', '.join(f'{columna}: {valor}' for columna, valor in zip(columnas, filas[0]))
        return f'Encontré un resultado: {detalle}.'
    return f'Encontré {len(filas)} filas que responden a tu pregunta. Te dejo el detalle en la tabla; puedes pedirme que lo acote por área o periodo.'


def contexto_llm():
    con = conectar()
    try:
        esquema = '\n'.join(
            f"{t}({', '.join(c[0] for c in con.execute(f'describe {t}').fetchall())})" for t in sorted(TABLAS_PERMITIDAS))
        docs = '\n'.join(f'[{d} v{v}] {tx}' for d, v, tx in
                         con.execute("select doc_id, version, texto from documentos where estado = 'vigente'").fetchall())
    finally:
        con.close()
    return ('Eres el asistente analítico de AulaActiva, de solo lectura. Responde SOLO con UNA sentencia SELECT de DuckDB, '
            'sin explicación ni bloques de código. No entregues datos individuales de suscriptores (agrega siempre). '
            'Para preguntas de políticas consulta la tabla documentos filtrando estado = \'vigente\'. Tablas:\n'
            + esquema + '\nDocumentos vigentes:\n' + docs)


def generate_sql(pregunta, proveedor, modelo, clave, historial=None):
    """Pide SQL a NVIDIA NIM; la clave se usa solo durante esta solicitud."""
    if proveedor != 'nvidia':
        raise ValueError('proveedor no compatible')
    sistema = contexto_llm()
    mensajes = [{'role': 'system', 'content': sistema}]
    for turno in (historial or [])[-8:]:
        if turno.role in {'user', 'assistant'} and turno.content.strip():
            mensajes.append({'role': turno.role, 'content': turno.content[:1200]})
    mensajes.append({'role': 'user', 'content': pregunta})
    r = httpx.post(
        'https://integrate.api.nvidia.com/v1/chat/completions',
        headers={'Authorization': f'Bearer {clave}'},
        json={'model': modelo, 'temperature': 0, 'max_tokens': 400, 'messages': mensajes},
        timeout=30,
    )
    r.raise_for_status()
    texto = r.json()['choices'][0]['message']['content']
    # Se quitan las comillas de bloque si el modelo las agrega
    return re.sub(r'^```(sql)?|```$', '', texto.strip(), flags=re.I).strip()


class TurnoContexto(BaseModel):
    role: Literal['user', 'assistant']
    content: str = Field(max_length=1200)


class Consulta(BaseModel):
    modo: str = 'predefinida'
    id: int | None = None
    pregunta: str | None = Field(default=None, max_length=2000)
    historial: list[TurnoContexto] = Field(default_factory=list, max_items=8)


@app.post('/api/py/consulta')
def consulta(c: Consulta):
    if c.modo == 'predefinida':
        q = next((q for q in PREGUNTAS if q['id'] == c.id), None)
        if q is None:
            raise HTTPException(404, 'pregunta no encontrada')
        return dict(pregunta=q['pregunta'], modo='predefinida', **ejecutar(q['sql']))
    if c.modo == 'ia':
        respuesta_social = responder_mensaje_social((c.pregunta or '').strip())
        if respuesta_social is not None:
            return dict(pregunta=c.pregunta, **respuesta_social)
        disponible, proveedor, modelo, clave = config_llm()
        if not disponible:
            raise HTTPException(503, 'El asistente de datos no está disponible en este momento. Puedes elegir una pregunta sugerida.')
        if not (c.pregunta or '').strip():
            raise HTTPException(400, 'escriba una pregunta')
        if not re.fullmatch(r'[a-zA-Z0-9._:/-]{1,120}', modelo):
            raise HTTPException(400, 'El identificador del modelo no es válido.')
        try:
            sql = generate_sql(c.pregunta.strip(), proveedor, modelo, clave, c.historial)
        except httpx.HTTPStatusError as exc:
            estado = exc.response.status_code
            if estado in {401, 403}:
                raise HTTPException(400, 'NVIDIA no aceptó la clave API. Revísala y vuelve a configurarla.') from exc
            if estado == 429:
                raise HTTPException(429, 'NVIDIA alcanzó el límite de uso de esta clave. Inténtalo más tarde o revisa tu cuenta.') from exc
            if estado in {400, 404}:
                raise HTTPException(400, 'NVIDIA rechazó el modelo o los parámetros. Revisa el ID del modelo.') from exc
            raise HTTPException(502, f'NVIDIA respondió con un error (HTTP {estado}).') from exc
        except httpx.TimeoutException as exc:
            raise HTTPException(504, 'NVIDIA tardó demasiado en responder. Inténtalo de nuevo.') from exc
        except httpx.RequestError as exc:
            raise HTTPException(502, 'No se pudo conectar con NVIDIA. Revisa tu conexión e inténtalo de nuevo.') from exc
        except Exception as exc:
            raise HTTPException(502, 'NVIDIA devolvió una respuesta que no se pudo procesar.') from exc
        # El SQL del modelo pasa por el MISMO validador antes de ejecutarse
        resultado = ejecutar(sql)
        return dict(pregunta=c.pregunta, modo='ia', respuesta=resumir_resultado_chat(resultado), **resultado)
    raise HTTPException(400, 'modo no válido')
