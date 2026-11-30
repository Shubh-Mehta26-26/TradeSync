from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from tradesync import main


def test_liveness_does_not_connect_to_database(monkeypatch):
    def unexpected_connection():
        raise AssertionError("liveness should be independent of the database")

    monkeypatch.setattr(main.engine, "connect", unexpected_connection)
    client = TestClient(main.app)
    for path in ("/healthz", "/api/v1/health"):
        response = client.get(path)
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}


def test_readiness_hides_connection_errors(monkeypatch):
    def failed_connection():
        raise OperationalError(None, None, RuntimeError("sensitive detail"))

    monkeypatch.setattr(main.engine, "connect", failed_connection)
    client = TestClient(main.app)
    for path in ("/readyz", "/api/v1/ready"):
        response = client.get(path)
        assert response.status_code == 503
        assert response.json() == {"status": "unavailable"}
