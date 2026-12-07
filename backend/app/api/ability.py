from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_current_user, get_db
from app.models.models import User, AbilitySnapshot, AbilityHistory
from app.services.ability import snapshot_to_scores

router = APIRouter(prefix="/api/ability", tags=["ability"])


@router.get("/me")
async def get_my_ability(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AbilitySnapshot).where(AbilitySnapshot.user_id == current_user.id)
    )
    snapshot = result.scalar_one_or_none()
    return snapshot_to_scores(snapshot)


@router.get("/history")
async def get_ability_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AbilityHistory)
        .where(AbilityHistory.user_id == current_user.id)
        .order_by(AbilityHistory.recorded_at.asc())
    )
    rows = result.scalars().all()
    return [
        {
            "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
            "hands_on": r.hands_on, "logical": r.logical, "research": r.research,
            "collaboration": r.collaboration, "resilience": r.resilience, "presentation": r.presentation,
            "project_count": r.project_count, "revision_count": r.revision_count,
            "trigger_stage": r.trigger_stage,
        }
        for r in rows
    ]
