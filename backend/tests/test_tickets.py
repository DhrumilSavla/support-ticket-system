def test_create_ticket_defaults(client, register, create_ticket):
    headers = register()
    ticket = create_ticket(headers, priority="High")
    assert ticket["status"] == "Open"
    assert ticket["priority"] == "High"
    assert ticket["creator"]["email"] == "user@example.com"
    assert ticket["created_at"] and ticket["updated_at"]
    assert [a["action"] for a in ticket["activities"]] == ["TICKET_CREATED"]


def test_create_ticket_validation(client, register):
    headers = register()
    res = client.post("/api/tickets", json={"title": "  ", "description": "short", "priority": "Urgent"}, headers=headers)
    assert res.status_code == 422
    assert {"title", "description", "priority"} <= res.json()["errors"].keys()


def test_users_only_see_their_own_tickets(client, register, create_ticket):
    alice = register(email="alice@example.com")
    bob = register(email="bob@example.com")
    create_ticket(alice, title="Alice ticket")
    bob_ticket = create_ticket(bob, title="Bob ticket")

    listing = client.get("/api/tickets", headers=alice).json()
    assert [t["title"] for t in listing["items"]] == ["Alice ticket"]
    assert listing["total"] == 1

    # Alice cannot read, edit or delete Bob's ticket.
    tid = bob_ticket["id"]
    assert client.get(f"/api/tickets/{tid}", headers=alice).status_code == 404
    assert client.patch(f"/api/tickets/{tid}", json={"title": "Hacked title"}, headers=alice).status_code == 404
    assert client.delete(f"/api/tickets/{tid}", headers=alice).status_code == 404
    assert client.get(f"/api/tickets/{tid}", headers=bob).status_code == 200


def test_owner_can_edit_and_delete_open_ticket(client, register, create_ticket):
    headers = register()
    ticket = create_ticket(headers)
    res = client.patch(f"/api/tickets/{ticket['id']}", json={"title": "Printer fixed?", "priority": "Low"}, headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["title"] == "Printer fixed?" and body["priority"] == "Low"
    assert body["activities"][-1]["action"] == "TICKET_UPDATED"

    assert client.delete(f"/api/tickets/{ticket['id']}", headers=headers).status_code == 200
    assert client.get(f"/api/tickets/{ticket['id']}", headers=headers).status_code == 404


def test_user_cannot_edit_or_delete_non_open_ticket(client, register, admin_headers, create_ticket):
    headers = register()
    ticket = create_ticket(headers)
    client.patch(f"/api/tickets/{ticket['id']}/status", json={"status": "In Progress"}, headers=admin_headers)

    assert client.patch(f"/api/tickets/{ticket['id']}", json={"title": "New title"}, headers=headers).status_code == 409
    assert client.delete(f"/api/tickets/{ticket['id']}", headers=headers).status_code == 409


def test_only_admin_can_change_status(client, register, admin_headers, create_ticket):
    headers = register()
    ticket = create_ticket(headers)
    url = f"/api/tickets/{ticket['id']}/status"

    assert client.patch(url, json={"status": "Resolved"}, headers=headers).status_code == 403

    res = client.patch(url, json={"status": "In Progress", "note": "Looking into it."}, headers=admin_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "In Progress"
    last = body["activities"][-1]
    assert last["action"] == "STATUS_UPDATED"
    assert (last["old_value"], last["new_value"]) == ("Open", "In Progress")
    assert last["description"] == "Looking into it."

    assert client.patch(url, json={"status": "In Progress"}, headers=admin_headers).status_code == 400
    assert client.patch(url, json={"status": "Closed"}, headers=admin_headers).status_code == 422


def test_admin_sees_all_and_can_filter_and_search(client, register, admin_headers, create_ticket):
    a = register(email="a@example.com")
    b = register(email="b@example.com")
    create_ticket(a, title="VPN keeps disconnecting", priority="High")
    create_ticket(b, title="Request new laptop", priority="Low")
    t3 = create_ticket(b, title="vpn slow at night", priority="Medium")
    client.patch(f"/api/tickets/{t3['id']}/status", json={"status": "Resolved"}, headers=admin_headers)

    def titles(params):
        res = client.get("/api/tickets", params=params, headers=admin_headers)
        assert res.status_code == 200
        return {t["title"] for t in res.json()["items"]}

    assert len(titles({})) == 3
    assert titles({"search": "VPN"}) == {"VPN keeps disconnecting", "vpn slow at night"}
    assert titles({"status": "Resolved"}) == {"vpn slow at night"}
    assert titles({"priority": "Low"}) == {"Request new laptop"}
    assert titles({"search": "vpn", "status": "Open"}) == {"VPN keeps disconnecting"}
    # Regex characters are treated literally.
    assert titles({"search": ".*"}) == set()


def test_pagination_and_stats(client, register, admin_headers, create_ticket):
    headers = register()
    for i in range(12):
        create_ticket(headers, title=f"Ticket number {i}")
    page2 = client.get("/api/tickets", params={"page": 2, "page_size": 5}, headers=headers).json()
    assert page2["total"] == 12 and page2["pages"] == 3 and len(page2["items"]) == 5

    stats = client.get("/api/tickets/stats", headers=headers).json()
    assert stats["total"] == 12
    assert stats["by_status"] == {"Open": 12, "In Progress": 0, "Resolved": 0}


def test_invalid_ticket_id_returns_404(client, register):
    headers = register()
    assert client.get("/api/tickets/not-an-id", headers=headers).status_code == 404
