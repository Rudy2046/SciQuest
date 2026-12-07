from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Any


class TimelineEntryResponse(BaseModel):
    id: UUID
    stage_number: int
    entry_type: str
    content: str
    metadata_: dict[str, Any]
    created_by: UUID | None
    created_at: datetime
    model_config = {"from_attributes": True}
