from fastapi.testclient import TestClient
from api.index import app, MODELO

cliente = TestClient(app)


def test_salud():
    assert cliente.get('/api/py/salud').json() == {'estado': 'ok'}


def test_escenario_base_reproduce_el_colab():
    # Con los supuestos base la API debe dar las mismas cifras que cifras_clave.json del Colab
    r = cliente.post('/api/py/optimizar', json={}).json()
    ref = MODELO['referencia']
    assert r['estado'] == 'Optimal'
    assert r['optimo']['sesiones'] == {a: int(v) for a, v in ref['n'].items()}
    assert r['optimo']['mensajes'] == ref['mensajes']
    assert abs(r['optimo']['margen_tutorias'] - ref['margen']) < 1
    assert abs(r['politica']['margen_tutorias'] - ref['margen_politica']) < 1


def test_nunca_pasa_los_limites():
    r = cliente.post('/api/py/optimizar', json={'efecto': 0.06, 'demanda_pct': 20}).json()
    p = MODELO['parametros']
    assert r['optimo']['coste_tutoria'] <= p['pres_tut']
    assert r['optimo']['horas'] <= p['horas_tot']
    assert r['optimo']['coste_acompanamiento'] <= p['pres_acomp']


def test_efecto_cero_no_contacta():
    r = cliente.post('/api/py/optimizar', json={'efecto': 0}).json()
    assert r['optimo']['mensajes'] == 0 and r['optimo']['llamadas'] == 0


def test_infactible_no_se_presenta_como_optimo():
    r = cliente.post('/api/py/optimizar', json={'pres_tut': 5000}).json()
    assert r['estado'] != 'Optimal' and r['optimo'] is None
