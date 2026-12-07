import re
import uuid
import datetime
import random
import string
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, nullslast, func
from app.api.deps import get_db, get_current_teacher
from app.models.models import Class, Project, Stage, ProjectMember, User, TimelineEntry, StageVersion
from app.services.passwords import generate_password, hash_password

router = APIRouter(prefix="/api/teacher", tags=["teacher"])


class ClassSettingsUpdate(BaseModel):
    stage_mode: str  # "free" | "guided" | "strict"


class ClassCreate(BaseModel):
    name: str
    school: str | None = None


@router.get("/classes")
async def list_teacher_classes(
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Class).where(Class.teacher_id == current_user.id).order_by(Class.created_at.desc())
    )
    classes = result.scalars().all()
    return [
        {
            "id": str(c.id),
            "name": c.name,
            "school": c.school,
            "stage_mode": c.stage_mode,
            "invite_code": c.invite_code,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c in classes
    ]


@router.post("/classes", status_code=201)
async def create_teacher_class(
    body: ClassCreate,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    code = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))

    cls = Class(
        id=uuid.uuid4(),
        name=body.name,
        school=body.school,
        teacher_id=current_user.id,
        invite_code=code,
        stage_mode="guided",
    )
    db.add(cls)
    await db.commit()
    await db.refresh(cls)
    return {
        "id": str(cls.id),
        "name": cls.name,
        "school": cls.school,
        "stage_mode": cls.stage_mode,
        "invite_code": cls.invite_code,
        "created_at": cls.created_at.isoformat() if cls.created_at else None,
    }


@router.patch("/classes/{class_id}/settings")
async def update_class_settings(
    class_id: uuid.UUID,
    body: ClassSettingsUpdate,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    if body.stage_mode not in ("free", "guided", "strict"):
        raise HTTPException(status_code=400, detail="Invalid stage_mode")

    result = await db.execute(select(Class).where(Class.id == class_id))
    cls = result.scalar_one_or_none()
    if not cls:
        raise HTTPException(status_code=404, detail="Class not found")
    if cls.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your class")

    await db.execute(
        update(Class).where(Class.id == class_id).values(stage_mode=body.stage_mode)
    )
    await db.commit()
    return {"ok": True, "stage_mode": body.stage_mode}


@router.get("/classes/{class_id}/projects")
async def get_class_projects(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    # Verify the class belongs to this teacher
    cls_result = await db.execute(
        select(Class).where(Class.id == class_id, Class.teacher_id == current_user.id)
    )
    if not cls_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not your class")

    result = await db.execute(
        select(Project).where(Project.class_id == class_id)
    )
    projects = result.scalars().all()
    return [
        {
            "id": str(p.id),
            "title": p.title,
            "current_stage": p.current_stage,
            "status": p.status,
        }
        for p in projects
    ]


@router.get("/projects")
async def get_all_projects_for_teacher(
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    """Lists all projects with stage summary for teacher review."""

    # Get only projects in this teacher's classes
    projects_result = await db.execute(
        select(Project)
        .join(Class, Class.id == Project.class_id)
        .where(Class.teacher_id == current_user.id)
        .order_by(nullslast(Project.updated_at.desc()))
    )
    projects = projects_result.scalars().all()

    if not projects:
        return []

    project_ids = [p.id for p in projects]

    # Get all stages for these projects
    stages_result = await db.execute(
        select(Stage).where(Stage.project_id.in_(project_ids))
    )
    all_stages = stages_result.scalars().all()

    # Group stages by project
    stages_by_project: dict = {}
    for s in all_stages:
        stages_by_project.setdefault(s.project_id, []).append(s)

    # Get member names for each project
    members_result = await db.execute(
        select(ProjectMember, User)
        .join(User, User.id == ProjectMember.user_id)
        .where(ProjectMember.project_id.in_(project_ids))
    )
    members_by_project: dict = {}
    for pm, user in members_result.all():
        members_by_project.setdefault(pm.project_id, []).append({
            "name": user.name,
            "original_class": user.original_class,
            "role": pm.role,
        })

    # Get last AI response for each project (for "last activity" display)
    last_ai_result = await db.execute(
        select(TimelineEntry)
        .where(
            TimelineEntry.project_id.in_(project_ids),
            TimelineEntry.entry_type == "ai_response",
        )
        .order_by(TimelineEntry.created_at.desc())
    )
    last_ai_entries = last_ai_result.scalars().all()
    last_ai_by_project: dict = {}
    for e in last_ai_entries:
        if e.project_id not in last_ai_by_project:
            last_ai_by_project[e.project_id] = e

    # Latest student activity: saves (one version per save) and timeline
    # entries (chat, failure records, uploads); teacher comments don't count.
    last_activity: dict = {}
    for q in (
        select(StageVersion.project_id, func.max(StageVersion.created_at))
        .where(StageVersion.project_id.in_(project_ids))
        .group_by(StageVersion.project_id),
        select(TimelineEntry.project_id, func.max(TimelineEntry.created_at))
        .where(
            TimelineEntry.project_id.in_(project_ids),
            TimelineEntry.entry_type != "teacher_comment",
        )
        .group_by(TimelineEntry.project_id),
    ):
        for pid, ts in (await db.execute(q)).all():
            if ts and (pid not in last_activity or ts > last_activity[pid]):
                last_activity[pid] = ts

    result = []
    now = datetime.datetime.now(datetime.timezone.utc)
    for project in projects:
        stages = stages_by_project.get(project.id, [])
        stages_sorted = sorted(stages, key=lambda s: s.stage_number)

        submitted_stages = [s for s in stages if s.status == "submitted"]
        approved_stages = [s for s in stages if s.status == "approved"]

        last_update = max(
            [t for t in [project.created_at, last_activity.get(project.id),
                         *(st.submitted_at for st in stages)] if t],
            default=None,
        )
        if last_update and last_update.tzinfo is None:
            last_update = last_update.replace(tzinfo=datetime.timezone.utc)
        days_stalled = (now - last_update).days if last_update else 0

        last_ai = last_ai_by_project.get(project.id)

        result.append({
            "id": str(project.id),
            "title": project.title,
            "status": project.status,
            "current_stage": project.current_stage,
            "members": members_by_project.get(project.id, []),
            "stages": [
                {
                    "stage_number": s.stage_number,
                    "stage_name": s.stage_name,
                    "status": s.status,
                    "revision_count": s.revision_count,
                }
                for s in stages_sorted
            ],
            "submitted_count": len(submitted_stages),
            "approved_count": len(approved_stages),
            "days_stalled": days_stalled,
            "last_ai_snippet": (last_ai.content[:60] + "…") if last_ai and len(last_ai.content) > 60 else (last_ai.content if last_ai else None),
        })

    return result


class VisibilityBody(BaseModel):
    profile_public: bool


@router.patch("/students/{user_id}/visibility")
async def set_student_visibility(
    user_id: uuid.UUID,
    body: VisibilityBody,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import update as sql_update
    student_result = await db.execute(
        select(User).where(User.id == user_id, User.role == "student")
    )
    student = student_result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if not student.class_id:
        raise HTTPException(status_code=403, detail="Student not assigned to your class")

    cls_result = await db.execute(
        select(Class).where(Class.id == student.class_id, Class.teacher_id == current_user.id)
    )
    if not cls_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Student not in your class")

    await db.execute(
        sql_update(User).where(User.id == user_id).values(profile_public=body.profile_public)
    )
    await db.commit()
    return {"ok": True}


@router.get("/classes/{class_id}/students")
async def get_class_students(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    cls_result = await db.execute(
        select(Class).where(Class.id == class_id, Class.teacher_id == current_user.id)
    )
    if not cls_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not your class")

    result = await db.execute(
        select(User).where(User.class_id == class_id, User.role == "student")
    )
    students = result.scalars().all()
    return [
        {"id": str(s.id), "username": s.username, "name": s.name,
         "original_class": s.original_class, "profile_public": s.profile_public}
        for s in students
    ]


USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,30}$")


class StudentImport(BaseModel):
    lines: str


@router.post("/classes/{class_id}/students/import")
async def import_students(
    class_id: uuid.UUID,
    body: StudentImport,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    """Create student accounts from lines of "用户名 姓名 [行政班]". Passwords are returned only here."""
    cls_result = await db.execute(
        select(Class).where(Class.id == class_id, Class.teacher_id == current_user.id)
    )
    if not cls_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not your class")

    rows = [line.strip() for line in body.lines.splitlines() if line.strip()]
    wanted = [r.split()[0] for r in rows]
    taken_result = await db.execute(select(User.username).where(User.username.in_(wanted)))
    taken = set(taken_result.scalars().all())

    created, skipped, seen = [], [], set()
    for row in rows:
        parts = row.split()
        if len(parts) < 2:
            skipped.append({"line": row, "reason": "缺少姓名"})
            continue
        username, name = parts[0], parts[1]
        original_class = " ".join(parts[2:]) or None
        if not USERNAME_RE.match(username):
            skipped.append({"line": row, "reason": "用户名只能是 3–30 位字母、数字或下划线"})
            continue
        if username in taken or username in seen:
            skipped.append({"line": row, "reason": "用户名已存在"})
            continue
        seen.add(username)
        password = generate_password()
        db.add(User(
            username=username,
            name=name,
            original_class=original_class,
            password_hash=hash_password(password),
            role="student",
            class_id=class_id,
        ))
        created.append({"username": username, "name": name, "password": password})

    await db.commit()
    return {"created": created, "skipped": skipped}


class StudentUpdate(BaseModel):
    # Fields left out are unchanged; a blank original_class clears it.
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] | None = None
    original_class: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None = None
    username: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[A-Za-z0-9_]{3,30}$")] | None = None


@router.patch("/students/{user_id}")
async def update_student(
    user_id: uuid.UUID,
    body: StudentUpdate,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    student = (await db.execute(
        select(User)
        .join(Class, Class.id == User.class_id)
        .where(User.id == user_id, User.role == "student", Class.teacher_id == current_user.id)
    )).scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=403, detail="Student not in your class")

    if body.username is not None and body.username != student.username:
        taken = await db.execute(select(User.id).where(User.username == body.username))
        if taken.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="用户名已存在")
        student.username = body.username
    if body.name is not None:
        student.name = body.name
    if "original_class" in body.model_fields_set:
        student.original_class = body.original_class or None

    await db.commit()
    return {"id": str(student.id), "username": student.username,
            "name": student.name, "original_class": student.original_class}


@router.post("/students/{user_id}/reset-password")
async def reset_student_password(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User)
        .join(Class, Class.id == User.class_id)
        .where(User.id == user_id, User.role == "student", Class.teacher_id == current_user.id)
    )
    student = result.scalar_one_or_none()
    if not student:
        raise HTTPException(status_code=403, detail="Not your student")
    password = generate_password()
    student.password_hash = hash_password(password)
    await db.commit()
    return {"username": student.username, "password": password}
