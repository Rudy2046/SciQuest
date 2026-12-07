import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select, insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_user
from app.config import settings
from app.models.models import Project, ProjectMember, Stage, TimelineEntry, User
from app.agents.graph import build_graph, AgentState
from app.database import AsyncSessionLocal

router = APIRouter(prefix="/api/projects", tags=["chat"])


class ChatRequest(BaseModel):
    stage: int
    message: str
    route_key: str | None = None


@router.post("/{project_id}/chat")
async def chat(
    project_id: uuid.UUID,
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify membership
    result = await db.execute(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == current_user.id,
        )
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Not a project member")

    # Load project
    result = await db.execute(select(Project).where(Project.id == project_id))
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Load current stage
    result = await db.execute(
        select(Stage).where(
            Stage.project_id == project_id,
            Stage.stage_number == body.stage,
        )
    )
    stage = result.scalar_one_or_none()

    # Load stage 1 content for context (used in stage 2+ prompts)
    stage_1_summary = ""
    if body.stage > 1:
        result = await db.execute(
            select(Stage).where(
                Stage.project_id == project_id,
                Stage.stage_number == 1,
            )
        )
        s1 = result.scalar_one_or_none()
        if s1 and s1.content:
            stage_1_summary = s1.content.get("summary", "")

    context = {
        "project_title": project.title or "（未命名项目）",
        "stage_content": json.dumps(stage.content if stage else {}, ensure_ascii=False),
        "stage_1_summary": stage_1_summary,
        "revision_count": stage.revision_count if stage else 0,
    }

    # Load recent chat history from timeline (last 20 entries = 10 exchanges)
    result = await db.execute(
        select(TimelineEntry)
        .where(
            TimelineEntry.project_id == project_id,
            TimelineEntry.stage_number == body.stage,
            TimelineEntry.entry_type.in_(["student_input", "ai_response"]),
        )
        .order_by(TimelineEntry.created_at.desc())
        .limit(20)
    )
    recent = list(reversed(result.scalars().all()))

    messages = [
        {
            "role": "user" if e.entry_type == "student_input" else "assistant",
            "content": e.content,
        }
        for e in recent
    ]
    # Append current user message
    messages.append({"role": "user", "content": body.message})

    # Save student_input to timeline
    await db.execute(
        insert(TimelineEntry).values(
            id=uuid.uuid4(),
            project_id=project_id,
            stage_number=body.stage,
            entry_type="student_input",
            content=body.message,
            metadata_={},
            created_by=current_user.id,
            created_at=datetime.now(timezone.utc),
        )
    )
    await db.commit()

    # Capture for closure
    captured_project_id = project_id
    captured_stage = body.stage
    ai_text_parts: list[str] = []

    async def generate():
        trajectory_text = ""
        try:
            graph = build_graph()
            state: AgentState = {
                "stage_number": captured_stage,
                "context": context,
                "messages": messages,
                "intent": "",
                "retrieved": "",
                "answer": "",
                "trajectory": "",
            }
            # Only the 'coach' node's LLM tokens go to the client. Other
            # nodes' LLM calls (record_trajectory included) can still emit
            # on_chat_model_stream events internally — that depends on the
            # model implementation, not on whether the call is streaming —
            # but they're tagged with their own langgraph_node name, and
            # it's that `langgraph_node == "coach"` check below, not the
            # event type, that excludes them from the client-visible stream.
            async for ev in graph.astream_events(state, version="v2"):
                if (
                    ev["event"] == "on_chat_model_stream"
                    and ev.get("metadata", {}).get("langgraph_node") == "coach"
                ):
                    tok = ev["data"]["chunk"].content
                    if tok:
                        ai_text_parts.append(tok)
                        yield f"data: {json.dumps({'token': tok}, ensure_ascii=False)}\n\n"
                elif (
                    ev["event"] == "on_chain_end"
                    and ev.get("metadata", {}).get("langgraph_node") == "record_trajectory"
                ):
                    # astream_events doesn't hand back a final return value;
                    # the node's own on_chain_end event carries the graph
                    # state (as data.output) at the point that node finished.
                    trajectory_text = ev["data"]["output"].get("trajectory", "")
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
        finally:
            # Save complete AI response + trajectory using a fresh session
            # to avoid state issues
            if ai_text_parts or trajectory_text:
                async with AsyncSessionLocal() as save_db:
                    if ai_text_parts:
                        full_response = "".join(ai_text_parts)
                        await save_db.execute(
                            insert(TimelineEntry).values(
                                id=uuid.uuid4(),
                                project_id=captured_project_id,
                                stage_number=captured_stage,
                                entry_type="ai_response",
                                content=full_response,
                                metadata_={},
                                created_by=None,
                                created_at=datetime.now(timezone.utc),
                            )
                        )
                    if trajectory_text:
                        await save_db.execute(
                            insert(TimelineEntry).values(
                                id=uuid.uuid4(),
                                project_id=captured_project_id,
                                stage_number=captured_stage,
                                entry_type="reflection",
                                content=trajectory_text,
                                metadata_={"source": "ai_trajectory"},
                                created_by=None,
                                created_at=datetime.now(timezone.utc),
                            )
                        )
                    await save_db.commit()
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
