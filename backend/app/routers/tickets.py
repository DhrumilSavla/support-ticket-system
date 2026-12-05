import math
import re
from typing import Literal

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo import ASCENDING, DESCENDING
from pymongo.database import Database

from ..database import get_db, utcnow
from ..deps import get_current_user, require_admin
from ..schemas import (
    ActivityAction,
    MessageResponse,
    Priority,
    StatusUpdate,
    TicketCreate,
    TicketListResponse,
    TicketOut,
    TicketStats,
    TicketStatus,
    TicketUpdate,
)

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

SORTS = {
    "newest": [("created_at", DESCENDING)],
    "oldest": [("created_at", ASCENDING)],
    "updated": [("updated_at", DESCENDING)],
}


# ---------- helpers ----------

def _is_admin(user: dict) -> bool:
    return user.get("role") == "admin"


def _scope(user: dict) -> dict:
    """Base query: admins see every ticket, users only their own."""
    return {} if _is_admin(user) else {"created_by": user["user_id"]}


def _object_id(ticket_id: str) -> ObjectId:
    if not ObjectId.is_valid(ticket_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Ticket not found.")
    return ObjectId(ticket_id)


def _find_ticket(db: Database, ticket_id: str, user: dict) -> dict:
    # Tickets owned by someone else return 404 (not 403) so their existence is not leaked.
    ticket = db.tickets.find_one({"_id": _object_id(ticket_id), **_scope(user)})
    if ticket is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Ticket not found.")
    return ticket


def _users_by_id(db: Database, user_ids: set[str]) -> dict[str, dict]:
    if not user_ids:
        return {}
    cursor = db.users.find({"user_id": {"$in": list(user_ids)}}, {"user_id": 1, "name": 1, "email": 1})
    return {u["user_id"]: u for u in cursor}


def _serialize(ticket: dict, users: dict[str, dict], include_activities: bool = True) -> TicketOut:
    creator = users.get(ticket["created_by"])
    activities = []
    if include_activities:
        for a in ticket.get("activities", []):
            actor = users.get(a["performed_by"])
            activities.append({**a, "performed_by_name": actor["name"] if actor else None})
    return TicketOut(
        id=str(ticket["_id"]),
        title=ticket["title"],
        description=ticket["description"],
        priority=ticket["priority"],
        status=ticket["status"],
        created_by=ticket["created_by"],
        creator=(
            {"user_id": creator["user_id"], "name": creator["name"], "email": creator["email"]}
            if creator
            else None
        ),
        activities=activities,
        created_at=ticket["created_at"],
        updated_at=ticket["updated_at"],
    )


def _ticket_detail(db: Database, ticket: dict) -> TicketOut:
    ids = {ticket["created_by"], *(a["performed_by"] for a in ticket.get("activities", []))}
    return _serialize(ticket, _users_by_id(db, ids))


def _ensure_owner_and_open(ticket: dict, user: dict, action: str) -> None:
    if ticket["created_by"] != user["user_id"]:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=f"Only the ticket creator can {action} it.")
    if ticket["status"] != TicketStatus.OPEN.value:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail=f"Only open tickets can be {action}d. This ticket is {ticket['status']}.",
        )


# ---------- routes ----------

@router.get("", response_model=TicketListResponse)
def list_tickets(
    status_filter: TicketStatus | None = Query(None, alias="status"),
    priority: Priority | None = None,
    search: str | None = Query(None, max_length=100),
    sort: Literal["newest", "oldest", "updated"] = "newest",
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    query = _scope(user)
    if status_filter:
        query["status"] = status_filter.value
    if priority:
        query["priority"] = priority.value
    if search and search.strip():
        # Escape user input so it is matched literally (no regex injection).
        query["title"] = {"$regex": re.escape(search.strip()), "$options": "i"}

    total = db.tickets.count_documents(query)
    cursor = (
        db.tickets.find(query, {"activities": 0})
        .sort(SORTS[sort])
        .skip((page - 1) * page_size)
        .limit(page_size)
    )
    tickets = list(cursor)
    users = _users_by_id(db, {t["created_by"] for t in tickets})
    return TicketListResponse(
        items=[_serialize(t, users, include_activities=False) for t in tickets],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


@router.get("/stats", response_model=TicketStats)
def ticket_stats(user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    def counts(field: str, values) -> dict[str, int]:
        result = {v.value: 0 for v in values}
        pipeline = [{"$match": _scope(user)}, {"$group": {"_id": f"${field}", "count": {"$sum": 1}}}]
        for row in db.tickets.aggregate(pipeline):
            result[row["_id"]] = row["count"]
        return result

    by_status = counts("status", TicketStatus)
    return TicketStats(
        total=sum(by_status.values()),
        by_status=by_status,
        by_priority=counts("priority", Priority),
    )


@router.post("", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def create_ticket(body: TicketCreate, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    now = utcnow()
    ticket = {
        "title": body.title,
        "description": body.description,
        "priority": body.priority.value,
        "status": TicketStatus.OPEN.value,
        "created_by": user["user_id"],
        "activities": [
            {
                "action": ActivityAction.TICKET_CREATED.value,
                "performed_by": user["user_id"],
                "description": "Ticket created successfully.",
                "timestamp": now,
            }
        ],
        "created_at": now,
        "updated_at": now,
    }
    ticket["_id"] = db.tickets.insert_one(ticket).inserted_id
    return _ticket_detail(db, ticket)


@router.get("/{ticket_id}", response_model=TicketOut)
def get_ticket(ticket_id: str, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    return _ticket_detail(db, _find_ticket(db, ticket_id, user))


@router.patch("/{ticket_id}", response_model=TicketOut)
def update_ticket(
    ticket_id: str,
    body: TicketUpdate,
    user: dict = Depends(get_current_user),
    db: Database = Depends(get_db),
):
    ticket = _find_ticket(db, ticket_id, user)
    _ensure_owner_and_open(ticket, user, "edit")

    changes = {k: (v.value if isinstance(v, Priority) else v) for k, v in body.model_dump(exclude_none=True).items()}
    changes = {k: v for k, v in changes.items() if ticket.get(k) != v}
    if not changes:
        return _ticket_detail(db, ticket)

    now = utcnow()
    activity = {
        "action": ActivityAction.TICKET_UPDATED.value,
        "performed_by": user["user_id"],
        "description": f"Updated {', '.join(sorted(changes))}.",
        "timestamp": now,
    }
    if "priority" in changes:
        activity["old_value"] = ticket["priority"]
        activity["new_value"] = changes["priority"]

    # The status condition in the filter guards against a race with an admin status change.
    result = db.tickets.update_one(
        {"_id": ticket["_id"], "created_by": user["user_id"], "status": TicketStatus.OPEN.value},
        {"$set": {**changes, "updated_at": now}, "$push": {"activities": activity}},
    )
    if result.matched_count == 0:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Only open tickets can be edited.")
    return _ticket_detail(db, db.tickets.find_one({"_id": ticket["_id"]}))


@router.delete("/{ticket_id}", response_model=MessageResponse)
def delete_ticket(ticket_id: str, user: dict = Depends(get_current_user), db: Database = Depends(get_db)):
    ticket = _find_ticket(db, ticket_id, user)
    _ensure_owner_and_open(ticket, user, "delete")
    result = db.tickets.delete_one(
        {"_id": ticket["_id"], "created_by": user["user_id"], "status": TicketStatus.OPEN.value}
    )
    if result.deleted_count == 0:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Only open tickets can be deleted.")
    return MessageResponse(message="Ticket deleted.")


@router.patch("/{ticket_id}/status", response_model=TicketOut)
def update_status(
    ticket_id: str,
    body: StatusUpdate,
    admin: dict = Depends(require_admin),
    db: Database = Depends(get_db),
):
    ticket = _find_ticket(db, ticket_id, admin)
    new_status = body.status.value
    if ticket["status"] == new_status:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=f"Ticket is already {new_status}.")

    now = utcnow()
    activity = {
        "action": ActivityAction.STATUS_UPDATED.value,
        "performed_by": admin["user_id"],
        "old_value": ticket["status"],
        "new_value": new_status,
        "description": body.note or f"Status changed from {ticket['status']} to {new_status}.",
        "timestamp": now,
    }
    db.tickets.update_one(
        {"_id": ticket["_id"]},
        {"$set": {"status": new_status, "updated_at": now}, "$push": {"activities": activity}},
    )
    return _ticket_detail(db, db.tickets.find_one({"_id": ticket["_id"]}))
