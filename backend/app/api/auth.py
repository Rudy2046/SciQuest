import jwt
from datetime import datetime, timedelta, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Response, Cookie
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import settings
from app.database import get_db
from app.models.models import User
from app.schemas.auth import LoginRequest, ChangePasswordRequest, UserResponse
from app.services.passwords import check_password, hash_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

COOKIE_NAME = "token"
COOKIE_OPTS = dict(httponly=True, samesite="lax", secure=settings.cookie_secure,
                   max_age=settings.jwt_expire_hours * 3600)


def _make_token(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=settings.jwt_expire_hours),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def _decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")


@router.post("/login", response_model=UserResponse)
async def login(data: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)):
    ident = data.username.strip()
    result = await db.execute(select(User).where(or_(User.username == ident, User.email == ident)))
    user = result.scalar_one_or_none()
    if not user or not check_password(data.password, user.password_hash):
        raise HTTPException(401, "Invalid credentials")

    response.set_cookie(COOKIE_NAME, _make_token(user), **COOKIE_OPTS)
    return user


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, samesite="lax", path="/")
    return {"ok": True}


@router.get("/me", response_model=UserResponse)
async def me(
    token: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: AsyncSession = Depends(get_db),
):
    if not token:
        raise HTTPException(401, "Not authenticated")
    payload = _decode_token(token)
    result = await db.execute(select(User).where(User.id == UUID(payload["sub"])))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(401, "User not found")
    return user


@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    token: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: AsyncSession = Depends(get_db),
):
    if not token:
        raise HTTPException(401, "Not authenticated")
    payload = _decode_token(token)
    user = (await db.execute(select(User).where(User.id == UUID(payload["sub"])))).scalar_one_or_none()
    if not user:
        raise HTTPException(401, "User not found")
    if not check_password(data.old_password, user.password_hash):
        raise HTTPException(400, "原密码不正确")
    if len(data.new_password.encode()) > 72:
        raise HTTPException(400, "新密码太长，最多 72 字节（约 24 个汉字）")
    user.password_hash = hash_password(data.new_password)
    await db.commit()
    return {"ok": True}
