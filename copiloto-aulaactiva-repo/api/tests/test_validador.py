import pytest
from fastapi.testclient import TestClient
from api.index import app, validate_sql

cliente = TestClient(app)


@pytest.mark.parametrize('sql, esperado', [
    ('select count(*) from clientes', True),
    ('select linea, sum(solicitado) from demanda group by linea', True),
    ('drop table clientes', False),
    ('select * from clientes; delete from clientes', False),
    ("select * from read_csv('datos.csv')", False),
    ('select * from tabla_inventada', False),
    ('select id_cliente, region from clientes', False),
    ('select * from information_schema.tables', False),
])
def test_validador(sql, esperado):
    assert validate_sql(sql)[0] is esperado


def test_diez_preguntas_responden_sin_clave():
    for q in cliente.get('/api/py/preguntas').json():
        r = cliente.post('/api/py/consulta', json={'modo': 'predefinida', 'id': q['id']}).json()
        assert r['valido'] and r['filas'], q


def test_modo_ia_sin_clave(monkeypatch):
    monkeypatch.delenv('LLM_API_KEY', raising=False)
    assert cliente.get('/api/py/modo').json()['ia_disponible'] is False
    assert cliente.post('/api/py/consulta', json={'modo': 'ia', 'pregunta': 'hola'}).status_code == 400
