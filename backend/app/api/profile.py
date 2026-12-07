from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_db
from app.models.models import User, AbilitySnapshot, Project, ProjectMember
from app.services.ability import snapshot_to_scores

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("/{username}")
async def get_public_profile(
    username: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(User.name == username, User.role == "student")
    )
    user = result.scalars().first()
    if not user or not user.profile_public:
        raise HTTPException(status_code=404, detail="Profile not found")

    snapshot_result = await db.execute(
        select(AbilitySnapshot).where(AbilitySnapshot.user_id == user.id)
    )
    snapshot = snapshot_result.scalar_one_or_none()

    members_result = await db.execute(
        select(ProjectMember).where(
            ProjectMember.user_id == user.id,
            ProjectMember.role == "owner",
        )
    )
    members = members_result.scalars().all()

    completed_projects = []
    for m in members:
        proj_result = await db.execute(select(Project).where(Project.id == m.project_id))
        proj = proj_result.scalar_one_or_none()
        if proj and proj.status == "completed":
            completed_projects.append({"id": str(proj.id), "title": proj.title})

    ability = snapshot_to_scores(snapshot)

    return {
        "username": user.name,
        "school": user.school,
        "grade": user.grade,
        "ability": ability,
        "projects": completed_projects,
    }
