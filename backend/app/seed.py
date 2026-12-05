"""Seed the database with the admin account, demo users and sample tickets.

Usage (from the backend folder):
    python -m app.seed           # idempotent: only adds what is missing
    python -m app.seed --reset   # deletes ALL users and tickets first
"""
import argparse
from datetime import timedelta

from .config import get_settings
from .database import ensure_indexes, get_db, new_user_doc, seed_admin, utcnow

DEMO_USERS = [
    ("Alice Johnson", "alice@example.com", "User@1234"),
    ("Bob Smith", "bob@example.com", "User@1234"),
]

# (owner email, title, description, priority, status history, hours ago)
SAMPLE_TICKETS = [
    ("alice@example.com", "Unable to access my account",
     "I am unable to log into my account despite entering the correct credentials.",
     "High", ["In Progress"], 50),
    ("alice@example.com", "Invoice shows the wrong billing address",
     "My latest invoice still shows my old office address even though I updated it last month.",
     "Medium", [], 30),
    ("alice@example.com", "Dark mode request for the dashboard",
     "It would be great to have a dark theme for the dashboard when working late.",
     "Low", ["In Progress", "Resolved"], 120),
    ("bob@example.com", "Export to CSV fails with large reports",
     "Exporting a report with more than 5,000 rows shows a spinner forever and never downloads.",
     "High", [], 8),
    ("bob@example.com", "Password reset email not received",
     "I requested a password reset three times but no email arrived, including in my spam folder.",
     "Medium", ["In Progress"], 20),
    ("bob@example.com", "Typo on the pricing page",
     "The pricing page says 'monthy' instead of 'monthly' under the Pro plan.",
     "Low", ["In Progress", "Resolved"], 72),
]


def seed(reset: bool = False) -> None:
    db = get_db()
    if reset:
        db.tickets.delete_many({})
        db.users.delete_many({})
        print("Cleared users and tickets.")
    ensure_indexes(db)

    admin = seed_admin(db)
    print(f"Admin: {admin['email']}")

    users = {}
    for name, email, password in DEMO_USERS:
        user = db.users.find_one({"email": email})
        if not user:
            user = new_user_doc(name, email, password)
            db.users.insert_one(user)
            print(f"Created user {email}")
        users[email] = user

    if db.tickets.count_documents({"created_by": {"$in": [u["user_id"] for u in users.values()]}}):
        print("Sample tickets already present, skipping.")
        return

    now = utcnow()
    for owner_email, title, description, priority, history, hours_ago in SAMPLE_TICKETS:
        owner = users[owner_email]
        created = now - timedelta(hours=hours_ago)
        activities = [{
            "action": "TICKET_CREATED",
            "performed_by": owner["user_id"],
            "description": "Ticket created successfully.",
            "timestamp": created,
        }]
        status, ts = "Open", created
        for i, new_status in enumerate(history, start=1):
            ts = created + timedelta(hours=2 * i)
            activities.append({
                "action": "STATUS_UPDATED",
                "performed_by": admin["user_id"],
                "old_value": status,
                "new_value": new_status,
                "description": (
                    "Administrator started working on the ticket."
                    if new_status == "In Progress"
                    else "Issue fixed and verified."
                ),
                "timestamp": ts,
            })
            status = new_status
        db.tickets.insert_one({
            "title": title,
            "description": description,
            "priority": priority,
            "status": status,
            "created_by": owner["user_id"],
            "activities": activities,
            "created_at": created,
            "updated_at": ts,
        })
    print(f"Inserted {len(SAMPLE_TICKETS)} sample tickets into '{get_settings().mongodb_db}'.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="delete all users and tickets before seeding")
    seed(reset=parser.parse_args().reset)
