from fastapi.testclient import TestClient


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_db_reports_connected(client: TestClient) -> None:
    response = client.get("/api/v1/health/db")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_health_db_reports_unavailable_when_db_is_down(
    client: TestClient, monkeypatch
) -> None:
    async def fake_check() -> bool:
        return False

    monkeypatch.setattr("app.api.v1.routes.health.database_is_available", fake_check)
    response = client.get("/api/v1/health/db")
    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "unavailable"}
