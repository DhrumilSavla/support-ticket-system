"""Request / response models. All input validation happens here, on the server."""
import re
from datetime import datetime
from enum import Enum

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class Role(str, Enum):
    USER = "user"
    ADMIN = "admin"


class Priority(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"


class TicketStatus(str, Enum):
    OPEN = "Open"
    IN_PROGRESS = "In Progress"
    RESOLVED = "Resolved"


class ActivityAction(str, Enum):
    TICKET_CREATED = "TICKET_CREATED"
    TICKET_UPDATED = "TICKET_UPDATED"
    STATUS_UPDATED = "STATUS_UPDATED"


def _clean_text(value: str) -> str:
    return value.strip() if isinstance(value, str) else value


# ---------- Auth ----------

class RegisterRequest(BaseModel):
    # Any extra fields (e.g. "role") are ignored: registrations are always regular users.
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)

    _strip_name = field_validator("name", mode="before")(_clean_text)

    @field_validator("email")
    @classmethod
    def lower_email(cls, v: str) -> str:
        return v.lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password is too long.")
        if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("Password must contain at least one letter and one number.")
        return v


class LoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v):
        return v.strip().lower() if isinstance(v, str) else v


class UserOut(BaseModel):
    user_id: str
    name: str
    email: str
    role: Role
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Tickets ----------

class TicketCreate(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=10, max_length=2000)
    priority: Priority = Priority.MEDIUM

    _strip = field_validator("title", "description", mode="before")(_clean_text)


class TicketUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    priority: Priority | None = None

    _strip = field_validator("title", "description", mode="before")(_clean_text)

    @model_validator(mode="after")
    def at_least_one_field(self):
        if self.title is None and self.description is None and self.priority is None:
            raise ValueError("Provide at least one field to update.")
        return self


class StatusUpdate(BaseModel):
    status: TicketStatus
    note: str | None = Field(default=None, max_length=500)

    _strip = field_validator("note", mode="before")(_clean_text)


class UserSummary(BaseModel):
    user_id: str
    name: str
    email: str


class ActivityOut(BaseModel):
    action: ActivityAction
    performed_by: str
    performed_by_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    description: str
    timestamp: datetime


class TicketOut(BaseModel):
    id: str
    title: str
    description: str
    priority: Priority
    status: TicketStatus
    created_by: str
    creator: UserSummary | None = None
    activities: list[ActivityOut] = []
    created_at: datetime
    updated_at: datetime


class TicketListResponse(BaseModel):
    items: list[TicketOut]
    total: int
    page: int
    page_size: int
    pages: int


class TicketStats(BaseModel):
    total: int
    by_status: dict[str, int]
    by_priority: dict[str, int]


class MessageResponse(BaseModel):
    message: str
