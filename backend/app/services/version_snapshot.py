from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import insert, update
from app.models.models import Stage, StageVersion, TimelineEntry
from datetime import datetime, timezone
import uuid
from typing import Any


async def update_stage_content(
    db: AsyncSession,
    stage: Stage,
    new_content: dict[str, Any],
    user_id: uuid.UUID,
    change_reason: str | None = None,
) -> None:
    version_num = stage.revision_count + 1

    # 1. Snapshot the CURRENT (old) content before overwriting
    await db.execute(
        insert(StageVersion).values(
            id=uuid.uuid4(),
            stage_id=stage.id,
            project_id=stage.project_id,
            stage_number=stage.stage_number,
            version_num=version_num,
            content=stage.content if stage.content else {},
            change_reason=change_reason,
            created_by=user_id,
        )
    )

    # 2. Write stage_revision timeline entry (only on 2nd+ save)
    if version_num > 1:
        await db.execute(
            insert(TimelineEntry).values(
                id=uuid.uuid4(),
                project_id=stage.project_id,
                stage_number=stage.stage_number,
                entry_type="stage_revision",
                content=(
                    f"第{stage.stage_number}步内容更新（第{version_num}次修改）"
                    + (f"：{change_reason}" if change_reason else "")
                ),
                metadata_={"version_num": version_num},
                created_by=user_id,
                created_at=datetime.now(timezone.utc),
            )
        )

    # 3. Update the stage with new content and incremented revision_count
    await db.execute(
        update(Stage)
        .where(Stage.id == stage.id)
        .values(content=new_content, revision_count=version_num)
    )

    await db.commit()
