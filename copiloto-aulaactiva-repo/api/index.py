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

import duckdb
import httpx
import pulp as pl
import sqlglot
from sqlglot import exp
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, SecretStr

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
    return [dict(id=q['id'], pregunta=q['pregunta']) for q in PREGUNTAS]


# --- Modo IA: admite variables de entorno o una clave temporal enviada por la sesión del navegador
MODELOS_POR_DEFECTO = {
    'gemini': 'gemini-3.8-flash',
    'anthropic': 'claude-haiku-4-5-20251001',
    'openai': 'gpt-4o-mini',
}


def config_llm(proveedor_override=None, modelo_override=None, clave_override=None):
    proveedor = (proveedor_override or os.environ.get('LLM_PROVEEDOR', 'ninguno')).strip().lower()
    clave = (clave_override if clave_override is not None else os.environ.get('LLM_API_KEY', '')).strip()
    modelo = (modelo_override or os.environ.get('LLM_MODELO', '') or MODELOS_POR_DEFECTO.get(proveedor, '')).strip()
    disponible = proveedor in {'gemini', 'anthropic', 'openai'} and bool(clave)
    return disponible, proveedor, modelo, clave


@app.get('/api/py/modo')
def modo():
    disponible, proveedor, modelo, _ = config_llm()
    return dict(ia_disponible=disponible, proveedor=proveedor if disponible else 'ninguno', modelo=modelo if disponible else '')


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


def generate_sql(pregunta, proveedor, modelo, clave):
    """Pide SQL al proveedor; la clave se usa solo durante esta solicitud."""
    sistema = contexto_llm()
    if proveedor == 'gemini':
        r = httpx.post(f'https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent',
                       headers={'x-goog-api-key': clave},
                       json={'system_instruction': {'parts': [{'text': sistema}]}, 'contents': [{'parts': [{'text': pregunta}]}],
                             'generationConfig': {'temperature': 0}}, timeout=30)
        r.raise_for_status()
        texto = r.json()['candidates'][0]['content']['parts'][0]['text']
    elif proveedor == 'anthropic':
        r = httpx.post('https://api.anthropic.com/v1/messages',
                       headers={'x-api-key': clave, 'anthropic-version': '2023-06-01'},
                       json={'model': modelo, 'max_tokens': 400, 'system': sistema,
                             'messages': [{'role': 'user', 'content': pregunta}]}, timeout=30)
        r.raise_for_status()
        texto = r.json()['content'][0]['text']
    else:
        r = httpx.post('https://api.openai.com/v1/chat/completions', headers={'Authorization': f'Bearer {clave}'},
                       json={'model': modelo, 'temperature': 0,
                             'messages': [{'role': 'system', 'content': sistema}, {'role': 'user', 'content': pregunta}]}, timeout=30)
        r.raise_for_status()
        texto = r.json()['choices'][0]['message']['content']
    # Se quitan las comillas de bloque si el modelo las agrega
    return re.sub(r'^```(sql)?|```$', '', texto.strip(), flags=re.I).strip()


class Consulta(BaseModel):
    modo: str = 'predefinida'
    id: int | None = None
    pregunta: str | None = Field(default=None, max_length=2000)
    proveedor: str | None = Field(default=None, max_length=32)
    modelo: str | None = Field(default=None, max_length=120)
    api_key: SecretStr | None = None


@app.post('/api/py/consulta')
def consulta(c: Consulta):
    if c.modo == 'predefinida':
        q = next((q for q in PREGUNTAS if q['id'] == c.id), None)
        if q is None:
            raise HTTPException(404, 'pregunta no encontrada')
        return dict(pregunta=q['pregunta'], modo='predefinida', **ejecutar(q['sql']))
    if c.modo == 'ia':
        if c.proveedor and c.proveedor.strip().lower() not in MODELOS_POR_DEFECTO:
            raise HTTPException(400, 'El proveedor seleccionado no es compatible.')
        clave_temporal = c.api_key.get_secret_value() if c.api_key is not None else None
        if clave_temporal is not None and len(clave_temporal) > 512:
            raise HTTPException(400, 'La clave API excede el tamaño permitido.')
        disponible, proveedor, modelo, clave = config_llm(c.proveedor, c.modelo, clave_temporal)
        if not disponible:
            raise HTTPException(400, 'Configura un proveedor y una clave API para activar la pregunta libre.')
        if not (c.pregunta or '').strip():
            raise HTTPException(400, 'escriba una pregunta')
        if not re.fullmatch(r'[a-zA-Z0-9._:-]{1,120}', modelo):
            raise HTTPException(400, 'El identificador del modelo no es válido.')
        try:
            sql = generate_sql(c.pregunta.strip(), proveedor, modelo, clave)
        except httpx.HTTPStatusError as exc:
            estado = exc.response.status_code
            if estado in {401, 403}:
                raise HTTPException(400, 'La clave API no fue aceptada. Revísala y vuelve a configurarla.') from exc
            if estado == 429:
                raise HTTPException(429, 'El proveedor alcanzó su límite de uso. Inténtalo más tarde o revisa tu plan.') from exc
            raise HTTPException(502, f'El proveedor de IA respondió con un error (HTTP {estado}).') from exc
        except httpx.TimeoutException as exc:
            raise HTTPException(504, 'El proveedor de IA tardó demasiado en responder. Inténtalo de nuevo.') from exc
        except httpx.RequestError as exc:
            raise HTTPException(502, 'No se pudo conectar con el proveedor de IA. Revisa tu conexión e inténtalo de nuevo.') from exc
        except Exception as exc:
            raise HTTPException(502, 'El proveedor devolvió una respuesta que no se pudo procesar.') from exc
        # El SQL del modelo pasa por el MISMO validador antes de ejecutarse
        return dict(pregunta=c.pregunta, modo='ia', **ejecutar(sql))
    raise HTTPException(400, 'modo no válido')
