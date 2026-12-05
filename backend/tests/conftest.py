"""Tests run against an in-memory MongoDB (mongomock), never the real database."""
import mongomock
import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.database import ensure_indexes, get_db, seed_admin
from app.main import app


@pytest.fixture
def db():
    database = mongomock.MongoClient(tz_aware=True)["test_support_db"]
    ensure_indexes(database)
    seed_admin(database)
    return database


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    # Not used as a context manager, so the startup hook (which connects to the real DB) does not run.
    yield TestClient(app)
    app.dependency_overrides.clear()


def _auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def register(client):
    def _register(name="Test User", email="user@example.com", password="Secret123"):
        res = client.post("/api/auth/register", json={"name": name, "email": email, "password": password})
        assert res.status_code == 201, res.text
        return _auth_headers(res.json()["access_token"])
    return _register


@pytest.fixture
def admin_headers(client):
    s = get_settings()
    res = client.post("/api/auth/login", json={"email": s.admin_email, "password": s.admin_password})
    assert res.status_code == 200, res.text
    return _auth_headers(res.json()["access_token"])


@pytest.fixture
def create_ticket(client):
    def _create(headers, title="Printer not working", description="The office printer shows a paper jam error.", priority="Medium"):
        res = client.post("/api/tickets", json={"title": title, "description": description, "priority": priority}, headers=headers)
        assert res.status_code == 201, res.text
        return res.json()
    return _create
