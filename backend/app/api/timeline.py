import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_db, get_current_user
from app.api.access import assert_can_view_project
from app.models.models import TimelineEntry, ProjectMember, User

router = APIRouter(prefix="/api/projects", tags=["timeline"])


async def _assert_member(db: AsyncSession, project_id: uuid.UUID, user_id: uuid.UUID) -> None:
    result = await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a project member")


@router.get("/{project_id}/timeline/iteration")
async def get_iteration_timeline(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Returns only stage_revision entries for the IterationView visualization."""
    await assert_can_view_project(db, project_id, current_user)
    result = await db.execute(
        select(TimelineEntry)
        .where(
            TimelineEntry.project_id == project_id,
            TimelineEntry.entry_type == "stage_revision",
        )
        .order_by(TimelineEntry.created_at)
    )
    entries = result.scalars().all()
    return [
        {
            "id": str(e.id),
            "stage_number": e.stage_number,
            "entry_type": e.entry_type,
            "content": e.content,
            "metadata_": e.metadata_ if e.metadata_ else {},
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in entries
    ]


@router.get("/{project_id}/timeline")
async def get_timeline(
    project_id: uuid.UUID,
    stage: int | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await assert_can_view_project(db, project_id, current_user)

    q = (
        select(TimelineEntry)
        .where(TimelineEntry.project_id == project_id)
        .order_by(TimelineEntry.created_at.asc())
    )
    if stage is not None:
        q = q.where(TimelineEntry.stage_number == stage)

    result = await db.execute(q)
    entries = result.scalars().all()

    return [
        {
            "id": str(e.id),
            "stage_number": e.stage_number,
            "entry_type": e.entry_type,
            "content": e.content,
            "metadata_": e.metadata_,
            "created_by": str(e.created_by) if e.created_by else None,
            "created_at": e.created_at.isoformat(),
        }
        for e in entries
    ]


class FailureRecordRequest(BaseModel):
    stage_number: int = Field(ge=1, le=7)
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    # The AI reply the student was following when it failed.
    ai_message: str | None = Field(default=None, max_length=4000)


@router.post("/{project_id}/timeline/failure", status_code=201)
async def record_failure(
    project_id: uuid.UUID,
    body: FailureRecordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _assert_member(db, project_id, current_user.id)
    entry = TimelineEntry(
        id=uuid.uuid4(),
        project_id=project_id,
        stage_number=body.stage_number,
        entry_type="failure_record",
        content=body.content,
        metadata_={"ai_message": body.ai_message} if body.ai_message else {},
        created_by=current_user.id,
    )
    db.add(entry)
    await db.commit()
    return {"id": str(entry.id)}
