import uuid
import random
import string
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_db, get_current_user
from app.api.access import assert_can_view_project
from app.models.models import Project, Stage, ProjectMember, User
from app.schemas.projects import (
    ProjectCreate, JoinProjectRequest,
    ProjectResponse, ProjectListResponse,
)

router = APIRouter(prefix="/api/projects", tags=["projects"])

STAGE_NAMES = {
    1: "问题发现", 2: "深入理解", 3: "探索方案",
    4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流"
}


def _generate_invite_code() -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


@router.get("", response_model=ProjectListResponse)
async def list_projects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Project)
        .join(ProjectMember, ProjectMember.project_id == Project.id)
        .where(ProjectMember.user_id == current_user.id)
        .order_by(Project.created_at.desc())
    )
    projects = result.scalars().all()
    return {"projects": projects}


@router.post("", response_model=ProjectResponse, status_code=201)
async def create_project(
    body: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    project = Project(
        id=uuid.uuid4(),
        title=body.title,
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
    await db.refresh(project)
    return {
        "id": project.id,
        "title": project.title,
        "current_stage": project.current_stage,
        "status": project.status,
        "invite_code": project.invite_code,
        "created_at": project.created_at,
        "members": [{"id": current_user.id, "name": current_user.name, "role": "owner"}],
    }


@router.post("/join", status_code=200)
async def join_project(
    body: JoinProjectRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Project).where(Project.invite_code == body.invite_code.upper())
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="邀请码无效")

    existing = await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project.id,
            ProjectMember.user_id == current_user.id,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="已经是项目成员")

    db.add(ProjectMember(
        project_id=project.id,
        user_id=current_user.id,
        role="member",
    ))
    await db.commit()

    return {"project_id": str(project.id), "title": project.title}


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await assert_can_view_project(db, project_id, current_user)

    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    members_result = await db.execute(
        select(ProjectMember, User)
        .join(User, User.id == ProjectMember.user_id)
        .where(ProjectMember.project_id == project_id)
    )
    members = [
        {"id": user.id, "name": user.name, "role": pm.role}
        for pm, user in members_result.all()
    ]

    stages_result = await db.execute(
        select(Stage.stage_number, Stage.status).where(Stage.project_id == project_id)
    )
    stage_statuses = {str(num): status for num, status in stages_result.all()}

    return {
        "id": project.id,
        "title": project.title,
        "current_stage": project.current_stage,
        "status": project.status,
        "invite_code": project.invite_code,
        "created_at": project.created_at,
        "members": members,
        "stage_statuses": stage_statuses,
    }
