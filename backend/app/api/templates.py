import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_current_user, get_db
from app.models.models import User, ProjectTemplate, Project, ProjectMember, Stage
from app.api.projects import STAGE_NAMES, _generate_invite_code

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.get("")
async def list_templates(
    subject: str | None = None,
    difficulty: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(ProjectTemplate)
    if subject:
        q = q.where(ProjectTemplate.subject == subject)
    if difficulty:
        q = q.where(ProjectTemplate.difficulty == difficulty)
    rows = (await db.execute(q.order_by(ProjectTemplate.created_at))).scalars().all()
    return [{"id": str(t.id), "title": t.title, "subject": t.subject,
             "difficulty": t.difficulty, "description": t.description} for t in rows]


@router.post("/{template_id}/use")
async def create_from_template(
    template_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    t = (await db.execute(
        select(ProjectTemplate).where(ProjectTemplate.id == template_id)
    )).scalar_one_or_none()
    if not t:
        raise HTTPException(status_code=404, detail="模板不存在")

    project = Project(
        id=uuid.uuid4(),
        title=t.title,
        current_stage=1,
        status="active",
        invite_code=_generate_invite_code(),
        # Teacher views find projects through their class.
        class_id=current_user.class_id,
    )
    db.add(project)
    await db.flush()

    db.add(ProjectMember(
        project_id=project.id,
        user_id=current_user.id,
        role="owner",
    ))

    for num in range(1, 8):
        db.add(Stage(
            id=uuid.uuid4(),
            project_id=project.id,
            stage_number=num,
            stage_name=STAGE_NAMES[num],
            content={},
            revision_count=0,
            status="in_progress",
        ))

    await db.commit()
    return {"project_id": str(project.id)}
