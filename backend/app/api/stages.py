import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, insert, func
from app.api.deps import get_db, get_current_user, get_current_teacher
from app.models.models import Stage, ProjectMember, TimelineEntry, User, StageVersion, Project, Class
from app.schemas.stages import StageResponse, StageContentUpdate
from app.services.ability import update_ability_snapshot


class StageRejectBody(BaseModel):
    comment: str


class ApproveBody(BaseModel):
    dim1_score: int = Field(default=3, ge=1, le=5)
    dim2_score: int = Field(default=3, ge=1, le=5)


class RouteSelectBody(BaseModel):
    selected_routes: list[str]


class RouteUpdateBody(BaseModel):
    notes: str
    status: str = "in_progress"


VALID_ROUTES = {"physical", "ai_vision", "data_analysis", "software", "experiment"}

router = APIRouter(prefix="/api/projects", tags=["stages"])


async def _get_stage_or_404(db: AsyncSession, project_id: uuid.UUID, stage_number: int) -> Stage:
    result = await db.execute(
        select(Stage).where(
            Stage.project_id == project_id,
            Stage.stage_number == stage_number,
        )
    )
    stage = result.scalar_one_or_none()
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")
    return stage


async def _assert_member(db: AsyncSession, project_id: uuid.UUID, user_id: uuid.UUID):
    result = await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a project member")


async def _assert_teacher_owns_project(
    db: AsyncSession, project_id: uuid.UUID, teacher_id: uuid.UUID
):
    project_result = await db.execute(
        select(Project).where(Project.id == project_id)
    )
    project = project_result.scalar_one_or_none()
    if not project or not project.class_id:
        raise HTTPException(status_code=403, detail="Project not assigned to any class")
    class_result = await db.execute(
        select(Class).where(Class.id == project.class_id, Class.teacher_id == teacher_id)
    )
    if not class_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not your class")


def can_access_stage(
    stage_mode: str,
    target_stage: int,
    prev_stage_status: str | None,
) -> tuple[bool, str | None]:
    """Returns (allowed, hint_message). hint is None if no warning needed.

    Decided only by the previous stage's status: guided reminds until it is
    submitted, strict blocks until the teacher approves it.
    """
    if stage_mode == "free" or target_stage <= 1:
        return True, None

    prev = target_stage - 1
    if stage_mode == "guided":
        if prev_stage_status not in ("submitted", "approved"):
            return True, f"第{prev}步还没提交，确定先去第{target_stage}步吗？之前的内容随时可以回来补充。"
        return True, None

    if stage_mode == "strict":
        if prev_stage_status != "approved":
            return False, f"需要教师审批第{prev}步后才能继续。"
        return True, None

    return True, None


@router.get("/{project_id}/stages/{stage_number}", response_model=StageResponse)
async def get_stage(
    project_id: uuid.UUID,
    stage_number: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "teacher":
        await _assert_member(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)

    # Load project to get class_id and current_stage
    from app.models.models import Project, Class, Stage as StageModel
    project_result = await db.execute(
        select(Project).where(Project.id == project_id)
    )
    project = project_result.scalar_one()

    # Get stage_mode from class (default "guided" if no class)
    stage_mode = "guided"
    if project.class_id:
        class_result = await db.execute(
            select(Class).where(Class.id == project.class_id)
        )
        cls = class_result.scalar_one_or_none()
        if cls:
            stage_mode = cls.stage_mode

    # Get previous stage status for strict mode
    prev_stage_status = None
    if stage_number > 1:
        prev_result = await db.execute(
            select(StageModel).where(
                StageModel.project_id == project_id,
                StageModel.stage_number == stage_number - 1,
            )
        )
        prev = prev_result.scalar_one_or_none()
        if prev:
            prev_stage_status = prev.status

    allowed, hint = can_access_stage(stage_mode, stage_number, prev_stage_status)

    return {
        "id": str(stage.id),
        "stage_number": stage.stage_number,
        "stage_name": stage.stage_name,
        "content": stage.content,
        "revision_count": stage.revision_count,
        "status": stage.status,
        "teacher_comment": stage.teacher_comment,
        "access": {
            "allowed": allowed,
            "hint": hint,
            "stage_mode": stage_mode,
        }
    }


@router.put("/{project_id}/stages/{stage_number}/content")
async def update_stage_content(
    project_id: uuid.UUID,
    stage_number: int,
    body: StageContentUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _assert_member(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)
    from app.services.version_snapshot import update_stage_content as do_snapshot
    await do_snapshot(db, stage, body.content, current_user.id, body.change_reason)
    return {"ok": True}


@router.post("/{project_id}/stages/{stage_number}/submit")
async def submit_stage(
    project_id: uuid.UUID,
    stage_number: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _assert_member(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)
    if stage.revision_count == 0:
        raise HTTPException(status_code=400, detail="先保存内容再提交")
    # Already approved: resubmitting must not send it back to review.
    if stage.status == "approved":
        return {"ok": True}
    await db.execute(
        update(Stage).where(Stage.id == stage.id).values(
            status="submitted",
            submitted_at=datetime.now(timezone.utc),
        )
    )
    await db.commit()
    return {"ok": True}


@router.post("/{project_id}/stages/{stage_number}/approve")
async def approve_stage(
    project_id: uuid.UUID,
    stage_number: int,
    body: ApproveBody = ApproveBody(),
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    await _assert_teacher_owns_project(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)

    # Guard: don't double-count if already approved
    if stage.status == "approved":
        return {"ok": True}

    await db.execute(
        update(Stage).where(Stage.id == stage.id).values(
            status="approved",
            approved_at=datetime.now(timezone.utc),
        )
    )
    await db.flush()

    # Find the project owner (role="owner" in project_members)
    owner_result = await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.role == "owner",
        )
    )
    owner = owner_result.scalar_one_or_none()
    if owner:
        await update_ability_snapshot(
            db, owner.user_id, project_id, stage_number,
            body.dim1_score, body.dim2_score,
        )

    approved = await db.scalar(
        select(func.count()).select_from(Stage).where(
            Stage.project_id == project_id, Stage.status == "approved",
        )
    )
    if approved == 7:
        await db.execute(
            update(Project).where(Project.id == project_id).values(status="completed")
        )

    await db.commit()
    return {"ok": True}


@router.get("/{project_id}/stages/{stage_number}/versions")
async def list_stage_versions(
    project_id: uuid.UUID,
    stage_number: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _assert_member(db, project_id, current_user.id)
    result = await db.execute(
        select(StageVersion)
        .where(
            StageVersion.project_id == project_id,
            StageVersion.stage_number == stage_number,
        )
        .order_by(StageVersion.version_num)
    )
    versions = result.scalars().all()
    return [
        {
            "id": str(v.id),
            "version_num": v.version_num,
            "content": v.content,
            "change_reason": v.change_reason,
            "created_at": v.created_at.isoformat() if v.created_at else None,
        }
        for v in versions
    ]


@router.get("/{project_id}/stages/{stage_number}/versions/{version_num}")
async def get_stage_version(
    project_id: uuid.UUID,
    stage_number: int,
    version_num: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _assert_member(db, project_id, current_user.id)
    result = await db.execute(
        select(StageVersion).where(
            StageVersion.project_id == project_id,
            StageVersion.stage_number == stage_number,
            StageVersion.version_num == version_num,
        )
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(status_code=404, detail="版本不存在")
    return {
        "id": str(v.id),
        "version_num": v.version_num,
        "content": v.content,
        "change_reason": v.change_reason,
        "created_at": v.created_at.isoformat() if v.created_at else None,
    }


@router.post("/{project_id}/stages/{stage_number}/reject")
async def reject_stage(
    project_id: uuid.UUID,
    stage_number: int,
    body: StageRejectBody,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    await _assert_teacher_owns_project(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)
    await db.execute(
        update(Stage).where(Stage.id == stage.id).values(
            status="in_progress",
            teacher_comment=body.comment,
        )
    )
    await db.execute(
        update(Project)
        .where(Project.id == project_id, Project.status == "completed")
        .values(status="active")
    )
    await db.execute(
        insert(TimelineEntry).values(
            id=uuid.uuid4(),
            project_id=project_id,
            stage_number=stage_number,
            entry_type="teacher_comment",
            content=f"教师批注（第{stage_number}步）：{body.comment}",
            metadata_={"action": "reject"},
            created_by=current_user.id,
            created_at=datetime.now(timezone.utc),
        )
    )
    await db.commit()
    return {"ok": True}


@router.post("/{project_id}/stages/{stage_number}/routes")
async def select_routes(
    project_id: uuid.UUID,
    stage_number: int,
    body: RouteSelectBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if stage_number not in (4, 5, 6):
        raise HTTPException(status_code=400, detail="技术路线仅适用于第4-6步")

    invalid = set(body.selected_routes) - VALID_ROUTES
    if invalid:
        raise HTTPException(status_code=400, detail=f"无效路线：{invalid}")

    await _assert_member(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)

    current_content = stage.content or {}
    existing_routes = current_content.get("routes", {})

    new_routes = {}
    for route_key in body.selected_routes:
        new_routes[route_key] = existing_routes.get(route_key, {"status": "in_progress", "notes": ""})

    new_content = {
        **current_content,
        "selected_routes": body.selected_routes,
        "routes": new_routes,
    }

    await db.execute(
        update(Stage).where(Stage.id == stage.id).values(content=new_content)
    )
    await db.commit()
    return {"ok": True, "selected_routes": body.selected_routes}


@router.put("/{project_id}/stages/{stage_number}/routes/{route_key}")
async def update_route(
    project_id: uuid.UUID,
    stage_number: int,
    route_key: str,
    body: RouteUpdateBody,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if route_key not in VALID_ROUTES:
        raise HTTPException(status_code=400, detail="无效路线")

    await _assert_member(db, project_id, current_user.id)
    stage = await _get_stage_or_404(db, project_id, stage_number)

    content = stage.content or {}
    routes = content.get("routes", {})
    routes[route_key] = {"status": body.status, "notes": body.notes}

    new_content = {**content, "routes": routes}

    await db.execute(
        update(Stage).where(Stage.id == stage.id).values(content=new_content)
    )
    await db.commit()
    return {"ok": True}
