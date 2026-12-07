from pydantic import BaseModel
from uuid import UUID
from datetime import datetime


class ProjectCreate(BaseModel):
    title: str


class JoinProjectRequest(BaseModel):
    invite_code: str


class ProjectListItemResponse(BaseModel):
    id: UUID
    title: str | None
    current_stage: int
    status: str
    created_at: datetime
    model_config = {"from_attributes": True}


class ProjectListResponse(BaseModel):
    projects: list[ProjectListItemResponse]


class MemberResponse(BaseModel):
    id: UUID
    name: str
    role: str
    model_config = {"from_attributes": True}


class ProjectResponse(BaseModel):
    id: UUID
    title: str | None
    current_stage: int
    status: str
    invite_code: str | None
    created_at: datetime
    members: list[MemberResponse] = []
    stage_statuses: dict[str, str] = {}
    model_config = {"from_attributes": True}
