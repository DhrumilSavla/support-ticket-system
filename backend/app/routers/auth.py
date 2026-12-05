from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from ..database import get_db, new_user_doc
from ..deps import get_current_user
from ..schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut
from ..security import create_access_token, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _auth_response(user: dict) -> AuthResponse:
    return AuthResponse(access_token=create_access_token(user["user_id"]), user=UserOut(**user))


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, db: Database = Depends(get_db)):
    if db.users.find_one({"email": body.email}):
        raise HTTPException(status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    # Role is hard-coded: public registration can never create an administrator.
    user = new_user_doc(body.name, body.email, body.password, role="user")
    try:
        db.users.insert_one(user)
    except DuplicateKeyError:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    return _auth_response(user)


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, db: Database = Depends(get_db)):
    user = db.users.find_one({"email": body.email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    return _auth_response(user)


@router.get("/me", response_model=UserOut)
def me(user: dict = Depends(get_current_user)):
    return UserOut(**user)
