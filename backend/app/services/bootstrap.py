from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import User
from app.services.passwords import hash_password


async def ensure_initial_teacher(db: AsyncSession, username: str, password: str, name: str) -> None:
    """Create the first teacher account if the database has no teacher yet."""
    if not username or not password:
        return
    existing = await db.execute(select(User.id).where(User.role == "teacher").limit(1))
    if existing.first():
        return
    db.add(User(username=username, name=name, password_hash=hash_password(password), role="teacher"))
    await db.flush()
