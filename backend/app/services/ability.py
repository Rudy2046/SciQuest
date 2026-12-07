import uuid
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.models import AbilitySnapshot, AbilityHistory, ProjectMember, Stage

STAGE_DIMENSION_MAP: dict[int, tuple[str, str]] = {
    1: ("logical", "research"),
    2: ("research", "logical"),
    3: ("logical", "collaboration"),
    4: ("logical", "hands_on"),
    5: ("hands_on", "resilience"),
    6: ("hands_on", "research"),
    7: ("presentation", "collaboration"),
}

DIMENSIONS: tuple[str, ...] = (
    "hands_on", "logical", "research",
    "collaboration", "resilience", "presentation",
)


def snapshot_to_scores(snapshot: AbilitySnapshot | None) -> dict:
    """Convert a snapshot into displayable scores.

    Each dimension is the average teacher rating (1-5) across all approval
    events for that dimension, rescaled to 0-100. A dimension with no events
    reads 0. project_count / revision_count are volume metrics, returned raw.
    """
    if snapshot is None:
        return {
            **{d: 0 for d in DIMENSIONS},
            "project_count": 0,
            "revision_count": 0,
        }
    scores: dict = {}
    for dim in DIMENSIONS:
        total = getattr(snapshot, dim)
        count = getattr(snapshot, f"{dim}_count")
        scores[dim] = round(total / count / 5 * 100) if count else 0
    scores["project_count"] = snapshot.project_count
    scores["revision_count"] = snapshot.revision_count
    return scores


async def update_ability_snapshot(
    db: AsyncSession,
    user_id: uuid.UUID,
    project_id: uuid.UUID,
    stage_number: int,
    dim1_score: int = 3,
    dim2_score: int = 3,
) -> None:
    """Add stage approval scores to the student's AbilitySnapshot (upsert)."""
    dim1, dim2 = STAGE_DIMENSION_MAP[stage_number]

    result = await db.execute(
        select(AbilitySnapshot).where(AbilitySnapshot.user_id == user_id)
    )
    snapshot = result.scalar_one_or_none()

    if snapshot is None:
        snapshot = AbilitySnapshot(
            user_id=user_id,
            snapshot_date=datetime.now(timezone.utc),
            hands_on=0, logical=0, research=0,
            collaboration=0, resilience=0, presentation=0,
            hands_on_count=0, logical_count=0, research_count=0,
            collaboration_count=0, resilience_count=0, presentation_count=0,
            project_count=0, revision_count=0,
        )
        db.add(snapshot)

    # Accumulate the score sum and event count so the score can be read
    # back as an average (level), independent of how many projects (volume).
    setattr(snapshot, dim1, getattr(snapshot, dim1) + dim1_score)
    setattr(snapshot, f"{dim1}_count", getattr(snapshot, f"{dim1}_count") + 1)
    setattr(snapshot, dim2, getattr(snapshot, dim2) + dim2_score)
    setattr(snapshot, f"{dim2}_count", getattr(snapshot, f"{dim2}_count") + 1)
    snapshot.revision_count += 1
    snapshot.snapshot_date = datetime.now(timezone.utc)

    # Check if all 7 stages for this project are now approved
    stages_result = await db.execute(
        select(Stage).where(Stage.project_id == project_id)
    )
    all_stages = stages_result.scalars().all()
    # Count approved stages (the calling code updates status before calling this)
    approved = sum(1 for s in all_stages if s.status == "approved")
    if approved == 7:
        snapshot.project_count += 1

    scores = snapshot_to_scores(snapshot)
    db.add(AbilityHistory(
        user_id=user_id,
        hands_on=scores["hands_on"], logical=scores["logical"], research=scores["research"],
        collaboration=scores["collaboration"], resilience=scores["resilience"], presentation=scores["presentation"],
        project_count=scores["project_count"], revision_count=scores["revision_count"],
        trigger_project_id=project_id, trigger_stage=stage_number,
    ))

    await db.flush()
