import uuid
import pytest
from app.models.models import Class, ProjectTemplate
from tests.conftest import login


async def _make_class(db, teacher):
    cls = Class(id=uuid.uuid4(), name="科创一班", teacher_id=teacher.id,
                invite_code=uuid.uuid4().hex[:6].upper(), stage_mode="guided")
    db.add(cls)
    await db.flush()
    return cls


async def _teacher_project_ids(client, teacher_username):
    client.cookies.clear()
    await login(client, teacher_username)
    resp = await client.get("/api/teacher/projects")
    assert resp.status_code == 200, resp.text
    return {p["id"] for p in resp.json()}


@pytest.mark.asyncio
async def test_teacher_sees_project_created_by_own_student(client, db, make_user):
    teacher = await make_user("t_dash", role="teacher")
    cls = await _make_class(db, teacher)
    await make_user("s_dash", class_id=cls.id)

    await login(client, "s_dash")
    resp = await client.post("/api/projects", json={"title": "看板可见项目"})
    assert resp.status_code == 201, resp.text

    assert resp.json()["id"] in await _teacher_project_ids(client, "t_dash")


@pytest.mark.asyncio
async def test_teacher_sees_project_created_from_template(client, db, make_user):
    teacher = await make_user("t_tpl", role="teacher")
    cls = await _make_class(db, teacher)
    await make_user("s_tpl", class_id=cls.id)
    tpl = ProjectTemplate(id=uuid.uuid4(), title="模板项目", subject="信息",
                          difficulty="入门", description="测试")
    db.add(tpl)
    await db.flush()

    await login(client, "s_tpl")
    resp = await client.post(f"/api/templates/{tpl.id}/use")
    assert resp.status_code == 200, resp.text

    assert resp.json()["project_id"] in await _teacher_project_ids(client, "t_tpl")


@pytest.mark.asyncio
async def test_other_teacher_does_not_see_project(client, db, make_user):
    teacher = await make_user("t_own", role="teacher")
    await make_user("t_other", role="teacher")
    cls = await _make_class(db, teacher)
    await make_user("s_own", class_id=cls.id)

    await login(client, "s_own")
    resp = await client.post("/api/projects", json={"title": "别班看不到"})
    assert resp.status_code == 201, resp.text

    assert resp.json()["id"] not in await _teacher_project_ids(client, "t_other")
