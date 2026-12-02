"""Reparte el paquete que escribe el Colab (salidas/) en los archivos que usa el producto.

Uso:  python pipeline/separar_paquete.py RUTA/A/salidas

El pipeline pesado (limpieza, modelos, pronóstico, cartas) se ejecuta una sola vez en el Colab PMD2_G5_AulaActiva.
Aquí solo se copian sus resultados: así la web y el cuaderno no pueden mostrar cifras distintas.
"""
import json
import shutil
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
salidas = Path(sys.argv[1] if len(sys.argv) > 1 else 'salidas')

# Se lee el paquete completo y las cifras clave que escribió el Colab
paq = json.loads((salidas / 'paquete_app.json').read_text(encoding='utf-8'))
cifras = json.loads((salidas / 'cifras_clave.json').read_text(encoding='utf-8'))

# Un archivo por pestaña en public/data/ (la página los lee al construirse)
pestanas = {
    'inicio': dict(meta=paq['meta'], cifras=cifras, recomendacion=paq['recomendacion']),
    'suscriptores': dict(churn=paq['churn'], cartera=paq['cartera'], sin_consentimiento=paq['sin_consentimiento'],
                         supuestos=paq['supuestos']),
    'demanda': paq['pronostico'],
    'plan': dict(optimizacion=paq['optimizacion'], politica_texto=paq['politica_texto']),
    'control': paq['control'],
    'gobierno': dict(gobierno=paq['gobierno'], calidad=paq['calidad'], supuestos=paq['supuestos'], meta=paq['meta']),
    'asistente': dict(resumen=paq['asistente']['resumen'], res_tipo=paq['asistente']['res_tipo'],
                      documentos=paq['asistente']['documentos']),
}
destino = RAIZ / 'public' / 'data'
destino.mkdir(parents=True, exist_ok=True)
for nombre, contenido in pestanas.items():
    (destino / f'{nombre}.json').write_text(json.dumps(contenido, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

# Lo que necesita la API para resolver el plan en vivo: parámetros, demanda, cartera y política actual
opt = paq['optimizacion']
modelo = dict(
    parametros=opt['parametros'], areas=paq['meta']['areas'],
    dem_base=paq['pronostico']['dem_base'], dem_alta=paq['pronostico']['dem_alta'], rango=paq['pronostico']['rango'],
    cartera=[dict(id=c['id_cliente'], p=c['p_churn'], clv=c['clv6']) for c in paq['cartera']],
    politica=dict(n=opt['politica']['n_ajustado'], sel_mensaje=opt['politica']['sel_mensaje']),
    referencia=dict(n=opt['optimo']['n'], mensajes=cifras['mensajes_optimo'], margen=cifras['margen_tutorias_optimo'],
                    margen_politica=cifras['margen_tutorias_politica']),
    last4=paq['asistente']['last4'])
(RAIZ / 'data').mkdir(exist_ok=True)
(RAIZ / 'data' / 'modelo_plan.json').write_text(json.dumps(modelo, ensure_ascii=False), encoding='utf-8')

# Base de datos de solo lectura para "Pregúntale a tus datos"
shutil.copy(salidas / 'caso5_aulaactiva.duckdb', RAIZ / 'data' / 'aulaactiva.duckdb')

for f in sorted(destino.glob('*.json')) + sorted((RAIZ / 'data').glob('*')):
    print(f'{f.relative_to(RAIZ)}: {f.stat().st_size / 1e3:,.0f} KB')
