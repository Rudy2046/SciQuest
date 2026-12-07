import uuid
import hashlib
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_current_teacher, get_db
from app.config import settings
from app.models.models import User, Project, ProjectMember, Class, Signature

SECRET = settings.jwt_secret

router = APIRouter(prefix="/api", tags=["certificate"])


class CertBody(BaseModel):
    comment: str | None = None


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


@router.post("/projects/{project_id}/certificate")
async def issue_certificate(
    project_id: uuid.UUID,
    body: CertBody = CertBody(),
    current_user: User = Depends(get_current_teacher),
    db: AsyncSession = Depends(get_db),
):
    await _assert_teacher_owns_project(db, project_id, current_user.id)
    project = (await db.execute(
        select(Project).where(Project.id == project_id)
    )).scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")
    if project.status != "completed":
        raise HTTPException(status_code=400, detail="仅已完成的项目可颁发证书")

    # If a certificate already exists, return it (idempotent)
    existing = (await db.execute(
        select(Signature).where(Signature.project_id == project_id)
    )).scalars().first()
    if existing:
        return {
            "hash": existing.signature_hash,
            "signed_at": existing.signed_at.isoformat() if existing.signed_at else None,
        }

    owner = (await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.role == "owner",
        )
    )).scalar_one_or_none()
    signed_at = datetime.now(timezone.utc)
    raw = f"{project_id}:{owner.user_id if owner else ''}:{signed_at.isoformat()}:{SECRET}"
    sig_hash = hashlib.sha256(raw.encode()).hexdigest()
    db.add(Signature(
        id=uuid.uuid4(),
        project_id=project_id,
        signer_id=current_user.id,
        signer_role="teacher",
        signer_name=current_user.name,
        signer_org=current_user.school,
        comment=body.comment,
        signature_hash=sig_hash,
        signed_at=signed_at,
    ))
    await db.commit()
    return {"hash": sig_hash, "signed_at": signed_at.isoformat()}


@router.get("/certificate/{cert_hash}")
async def verify_certificate(cert_hash: str, db: AsyncSession = Depends(get_db)):
    sig = (await db.execute(
        select(Signature).where(Signature.signature_hash == cert_hash)
    )).scalars().first()
    if not sig:
        raise HTTPException(status_code=404, detail="证书不存在或无效")
    project = (await db.execute(
        select(Project).where(Project.id == sig.project_id)
    )).scalar_one_or_none()
    owner = (await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == sig.project_id,
            ProjectMember.role == "owner",
        )
    )).scalar_one_or_none()
    student = None
    if owner:
        student = (await db.execute(
            select(User).where(User.id == owner.user_id)
        )).scalar_one_or_none()
    return {
        "valid": True,
        "project_title": project.title if project else None,
        "student_name": student.name if student else None,
        "student_school": student.school if student else None,
        "signer_name": sig.signer_name,
        "signer_role": sig.signer_role,
        "signer_org": sig.signer_org,
        "comment": sig.comment,
        "signed_at": sig.signed_at.isoformat() if sig.signed_at else None,
        "hash": sig.signature_hash,
    }
