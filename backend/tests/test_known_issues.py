import datetime
import uuid
import pytest
from sqlalchemy import update
from app.models.models import Class, Project
from tests.conftest import login


async def _class_project(client, db, make_user):
    """A teacher's class with one student project. Leaves the student logged in."""
    tag = uuid.uuid4().hex[:6]
    teacher = await make_user(f"tk_{tag}", role="teacher")
    cls = Class(id=uuid.uuid4(), name="已知问题班", teacher_id=teacher.id,
                invite_code=tag.upper(), stage_mode="free")
    db.add(cls)
    await db.flush()
    await make_user(f"sk_{tag}", class_id=cls.id)
    await login(client, f"sk_{tag}")
    resp = await client.post("/api/projects", json={"title": "已知问题项目"})
    assert resp.status_code == 201, resp.text
    return tag, resp.json()["id"]


async def _as(client, username):
    client.cookies.clear()
    await login(client, username)


# 问题 1、2：本班老师能看项目、对话和轨迹；别的老师不能

@pytest.mark.asyncio
async def test_class_teacher_reads_project_and_timeline(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    r = await client.post(f"/api/projects/{pid}/timeline/failure",
                          json={"stage_number": 1, "content": "按 AI 说的做失败了"})
    assert r.status_code == 201, r.text

    await _as(client, f"tk_{tag}")
    project = await client.get(f"/api/projects/{pid}")
    assert project.status_code == 200, project.text
    assert project.json()["title"] == "已知问题项目"

    timeline = await client.get(f"/api/projects/{pid}/timeline?stage=1")
    assert timeline.status_code == 200, timeline.text
    assert [e["entry_type"] for e in timeline.json()] == ["failure_record"]

    assert (await client.get(f"/api/projects/{pid}/timeline/iteration")).status_code == 200


@pytest.mark.asyncio
async def test_other_teacher_cannot_read_project_or_timeline(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await make_user(f"to_{tag}", role="teacher")
    await _as(client, f"to_{tag}")

    assert (await client.get(f"/api/projects/{pid}")).status_code == 403
    assert (await client.get(f"/api/projects/{pid}/timeline")).status_code == 403
    assert (await client.get(f"/api/projects/{pid}/timeline/iteration")).status_code == 403


@pytest.mark.asyncio
async def test_teacher_cannot_write_failure_record(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await _as(client, f"tk_{tag}")
    r = await client.post(f"/api/projects/{pid}/timeline/failure",
                          json={"stage_number": 1, "content": "x"})
    assert r.status_code == 403


# 问题 3：七步全部通过后项目算「已完成」，可以发证书

@pytest.mark.asyncio
async def test_all_seven_approved_completes_project_and_allows_certificate(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await _as(client, f"tk_{tag}")

    for n in range(1, 7):
        assert (await client.post(f"/api/projects/{pid}/stages/{n}/approve", json={})).status_code == 200
    assert (await client.get(f"/api/projects/{pid}")).json()["status"] == "active"

    assert (await client.post(f"/api/projects/{pid}/stages/7/approve", json={})).status_code == 200
    assert (await client.get(f"/api/projects/{pid}")).json()["status"] == "completed"

    cert = await client.post(f"/api/projects/{pid}/certificate", json={"comment": "好"})
    assert cert.status_code == 200, cert.text


@pytest.mark.asyncio
async def test_rejecting_a_stage_reopens_completed_project(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await _as(client, f"tk_{tag}")
    for n in range(1, 8):
        await client.post(f"/api/projects/{pid}/stages/{n}/approve", json={})

    r = await client.post(f"/api/projects/{pid}/stages/3/reject", json={"comment": "数据再补一下"})
    assert r.status_code == 200, r.text
    assert (await client.get(f"/api/projects/{pid}")).json()["status"] == "active"


# 问题 4：停滞天数按最近一次学生活动算，不是按创建时间

async def _days_stalled(client, tag, pid):
    await _as(client, f"tk_{tag}")
    rows = (await client.get("/api/teacher/projects")).json()
    return next(p["days_stalled"] for p in rows if p["id"] == pid)


async def _age_project(db, pid, days):
    old = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)
    await db.execute(update(Project).where(Project.id == uuid.UUID(pid))
                     .values(created_at=old, updated_at=old))
    await db.flush()


@pytest.mark.asyncio
async def test_days_stalled_counts_from_creation_without_activity(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await _age_project(db, pid, 10)
    assert await _days_stalled(client, tag, pid) == 10


@pytest.mark.asyncio
async def test_saving_content_resets_days_stalled(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await _age_project(db, pid, 10)
    r = await client.put(f"/api/projects/{pid}/stages/1/content", json={"content": {"q": "新内容"}})
    assert r.status_code == 200, r.text
    assert await _days_stalled(client, tag, pid) == 0


@pytest.mark.asyncio
async def test_timeline_activity_resets_days_stalled(client, db, make_user):
    tag, pid = await _class_project(client, db, make_user)
    await _age_project(db, pid, 10)
    await client.post(f"/api/projects/{pid}/timeline/failure",
                      json={"stage_number": 1, "content": "失败了"})
    assert await _days_stalled(client, tag, pid) == 0
