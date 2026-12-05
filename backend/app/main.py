import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .database import ensure_indexes, get_db, seed_admin
from .routers import auth, tickets

logger = logging.getLogger("support_desk")


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = get_db()
    ensure_indexes(db)
    admin = seed_admin(db)
    logger.info("Database ready. Admin account: %s", admin["email"])
    yield


app = FastAPI(title="Support Ticket Management API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Return validation errors as {field: message} so the frontend can show them next to inputs."""
    errors: dict[str, str] = {}
    for err in exc.errors():
        loc = [str(part) for part in err["loc"] if part not in ("body", "query", "path")]
        field = ".".join(loc) or "request"
        errors.setdefault(field, err["msg"].removeprefix("Value error, "))
    return JSONResponse(
        status_code=422,
        content={"detail": "Please correct the highlighted fields.", "errors": errors},
    )


app.include_router(auth.router)
app.include_router(tickets.router)


@app.get("/api/health", tags=["health"])
def health():
    return {"status": "ok"}
