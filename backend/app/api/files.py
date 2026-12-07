import os
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File as FastAPIFile
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, insert
from app.api.deps import get_current_user, get_db
from app.models.models import File, User, TimelineEntry
from app.config import settings

router = APIRouter(prefix="/api", tags=["files"])

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "application/pdf": ".pdf",
    "video/mp4": ".mp4",
    "text/plain": ".txt",
}


@router.post("/projects/{project_id}/files")
async def upload_file(
    project_id: uuid.UUID,
    stage_number: int,
    file: UploadFile = FastAPIFile(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ALLOWED_TYPES and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="不支持的文件类型")

    content = await file.read()
    if len(content) > settings.max_file_size_mb * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"文件超过 {settings.max_file_size_mb}MB 限制")

    upload_dir = os.path.join(settings.upload_dir, str(project_id))
    os.makedirs(upload_dir, exist_ok=True)

    ext = ALLOWED_TYPES.get(file.content_type, os.path.splitext(file.filename or "")[1] or ".bin")
    file_id = uuid.uuid4()
    filename = f"{file_id}{ext}"
    file_path = os.path.join(upload_dir, filename)

    with open(file_path, "wb") as f:
        f.write(content)

    await db.execute(
        insert(File).values(
            id=file_id,
            project_id=project_id,
            stage_number=stage_number,
            file_type=file.content_type,
            original_name=file.filename,
            storage_path=file_path,
            uploaded_by=current_user.id,
            uploaded_at=datetime.now(timezone.utc),
        )
    )

    await db.execute(
        insert(TimelineEntry).values(
            id=uuid.uuid4(),
            project_id=project_id,
            stage_number=stage_number,
            entry_type="file_upload",
            content=f"上传文件：{file.filename}",
            metadata_={"file_id": str(file_id), "original_name": file.filename},
            created_by=current_user.id,
            created_at=datetime.now(timezone.utc),
        )
    )

    await db.commit()

    return {
        "id": str(file_id),
        "original_name": file.filename,
        "file_type": file.content_type,
        "stage_number": stage_number,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/projects/{project_id}/files")
async def list_files(
    project_id: uuid.UUID,
    stage_number: int | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = select(File).where(File.project_id == project_id)
    if stage_number is not None:
        query = query.where(File.stage_number == stage_number)
    query = query.order_by(File.uploaded_at.desc())

    result = await db.execute(query)
    files = result.scalars().all()

    return [
        {
            "id": str(f.id),
            "original_name": f.original_name,
            "file_type": f.file_type,
            "stage_number": f.stage_number,
            "uploaded_at": f.uploaded_at.isoformat() if f.uploaded_at else None,
        }
        for f in files
    ]


@router.get("/files/{file_id}")
async def download_file(
    file_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(File).where(File.id == file_id))
    file = result.scalar_one_or_none()
    if not file or not os.path.exists(file.storage_path):
        raise HTTPException(status_code=404, detail="文件不存在")

    return FileResponse(
        file.storage_path,
        filename=file.original_name,
        media_type=file.file_type or "application/octet-stream",
    )
