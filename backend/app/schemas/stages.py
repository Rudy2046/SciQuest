from pydantic import BaseModel
from uuid import UUID
from typing import Any


class StageAccess(BaseModel):
    allowed: bool
    hint: str | None
    stage_mode: str


class StageResponse(BaseModel):
    id: UUID
    stage_number: int
    stage_name: str
    content: dict[str, Any]
    revision_count: int
    status: str
    teacher_comment: str | None
    access: StageAccess | None = None
    model_config = {"from_attributes": True}


class StageContentUpdate(BaseModel):
    content: dict[str, Any]
    change_reason: str | None = None
