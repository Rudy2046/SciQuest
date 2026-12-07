from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.api.deps import get_current_user, get_db
from app.models.models import User, AbilitySnapshot, ProjectMember
from app.services.ability import snapshot_to_scores, DIMENSIONS

router = APIRouter(prefix="/api/badges", tags=["badges"])


@router.get("/me")
async def get_my_badges(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    snap_result = await db.execute(
        select(AbilitySnapshot).where(AbilitySnapshot.user_id == current_user.id)
    )
    snapshot = snap_result.scalar_one_or_none()
    scores = snapshot_to_scores(snapshot)

    owned_result = await db.execute(
        select(func.count()).select_from(ProjectMember).where(
            ProjectMember.user_id == current_user.id,
            ProjectMember.role == "owner",
        )
    )
    owned_count = owned_result.scalar() or 0

    project_count = scores["project_count"]
    revision_count = scores["revision_count"]
    dims_covered = 0
    max_dim = 0
    if snapshot is not None:
        for d in DIMENSIONS:
            if getattr(snapshot, f"{d}_count") > 0:
                dims_covered += 1
        max_dim = max(scores[d] for d in DIMENSIONS)

    badges = [
        {"key": "first_project", "name": "初次启航", "description": "创建你的第一个项目",
         "earned": owned_count >= 1, "progress": f"{owned_count}/1"},
        {"key": "seven_steps", "name": "七步登顶", "description": "完成一个项目的全部七步",
         "earned": project_count >= 1, "progress": f"{project_count}/1"},
        {"key": "persistent", "name": "精益求精", "description": "累计迭代 10 次",
         "earned": revision_count >= 10, "progress": f"{min(revision_count,10)}/10"},
        {"key": "versatile", "name": "多面手", "description": "六个能力维度都有得分",
         "earned": dims_covered >= 6, "progress": f"{dims_covered}/6"},
        {"key": "excellent", "name": "卓越表现", "description": "任一能力维度达到 90 分",
         "earned": max_dim >= 90, "progress": f"{max_dim}/90"},
        {"key": "prolific", "name": "项目达人", "description": "完成 3 个项目",
         "earned": project_count >= 3, "progress": f"{min(project_count,3)}/3"},
    ]
    return badges
