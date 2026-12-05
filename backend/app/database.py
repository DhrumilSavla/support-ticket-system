"""MongoDB connection, indexes and the seeded administrator account."""
import uuid
from datetime import datetime, timezone

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database

from .config import Settings, get_settings
from .security import hash_password

_client: MongoClient | None = None


def get_db() -> Database:
    """FastAPI dependency returning the application database (overridden in tests)."""
    global _client
    settings = get_settings()
    if _client is None:
        _client = MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=10_000, tz_aware=True)
    return _client[settings.mongodb_db]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def ensure_indexes(db: Database) -> None:
    db.users.create_index([("email", ASCENDING)], unique=True)
    db.users.create_index([("user_id", ASCENDING)], unique=True)
    # A user's dashboard lists their own tickets, newest first.
    db.tickets.create_index([("created_by", ASCENDING), ("created_at", DESCENDING)])
    # Admin dashboard filters.
    db.tickets.create_index([("status", ASCENDING), ("created_at", DESCENDING)])
    db.tickets.create_index([("priority", ASCENDING), ("created_at", DESCENDING)])
    db.tickets.create_index([("created_at", DESCENDING)])


def new_user_doc(name: str, email: str, password: str, role: str = "user") -> dict:
    now = utcnow()
    return {
        "user_id": str(uuid.uuid4()),
        "name": name,
        "email": email.lower(),
        "password_hash": hash_password(password),
        "role": role,
        "created_at": now,
        "updated_at": now,
    }


def seed_admin(db: Database, settings: Settings | None = None) -> dict:
    """Create the administrator account if it does not exist yet. Returns the admin document."""
    settings = settings or get_settings()
    email = settings.admin_email.lower()
    existing = db.users.find_one({"email": email})
    if existing:
        return existing
    doc = new_user_doc(settings.admin_name, email, settings.admin_password, role="admin")
    db.users.insert_one(doc)
    return doc
