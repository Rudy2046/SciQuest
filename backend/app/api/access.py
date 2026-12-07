import uuid
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import Class, Project, ProjectMember, User


async def assert_can_view_project(db: AsyncSession, project_id: uuid.UUID, user: User) -> None:
    """Project members, and the teacher of the project's class, may read it."""
    member = await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user.id,
        )
    )
    if member.scalar_one_or_none():
        return
    if user.role == "teacher":
        owns = await db.execute(
            select(Project.id)
            .join(Class, Class.id == Project.class_id)
            .where(Project.id == project_id, Class.teacher_id == user.id)
        )
        if owns.scalar_one_or_none():
            return
    raise HTTPException(status_code=403, detail="Not a project member")
