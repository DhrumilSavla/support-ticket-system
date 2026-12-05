def test_register_always_creates_regular_user(client):
    res = client.post("/api/auth/register", json={
        "name": "Mallory", "email": "Mallory@Example.com", "password": "Secret123", "role": "admin",
    })
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["role"] == "user"
    assert body["user"]["email"] == "mallory@example.com"
    assert body["access_token"]


def test_password_is_hashed(client, db):
    client.post("/api/auth/register", json={"name": "Hash Test", "email": "h@example.com", "password": "Secret123"})
    stored = db.users.find_one({"email": "h@example.com"})
    assert stored["password_hash"] != "Secret123"
    assert stored["password_hash"].startswith("$2")


def test_duplicate_email_rejected(client, register):
    register(email="dup@example.com")
    res = client.post("/api/auth/register", json={"name": "Dup", "email": "DUP@example.com", "password": "Secret123"})
    assert res.status_code == 409


def test_register_validation_errors(client):
    res = client.post("/api/auth/register", json={"name": "A", "email": "not-an-email", "password": "short"})
    assert res.status_code == 422
    errors = res.json()["errors"]
    assert {"name", "email", "password"} <= errors.keys()


def test_password_requires_letter_and_number(client):
    res = client.post("/api/auth/register", json={"name": "Weak", "email": "w@example.com", "password": "onlyletters"})
    assert res.status_code == 422
    assert "letter and one number" in res.json()["errors"]["password"]


def test_login_success_and_me(client, register):
    register(email="me@example.com")
    res = client.post("/api/auth/login", json={"email": " ME@example.com ", "password": "Secret123"})
    assert res.status_code == 200
    token = res.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "me@example.com"
    assert "password_hash" not in me.json()


def test_login_wrong_password(client, register):
    register(email="x@example.com")
    res = client.post("/api/auth/login", json={"email": "x@example.com", "password": "Wrong1234"})
    assert res.status_code == 401


def test_protected_routes_require_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/tickets").status_code == 401
    assert client.get("/api/tickets", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_seeded_admin_can_log_in(client, admin_headers):
    me = client.get("/api/auth/me", headers=admin_headers)
    assert me.json()["role"] == "admin"
