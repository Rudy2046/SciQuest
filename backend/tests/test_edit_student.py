import uuid
import pytest
from app.models.models import Class
from tests.conftest import login


async def _class_with_student(db, make_user):
    tag = uuid.uuid4().hex[:6]
    teacher = await make_user(f"te_{tag}", role="teacher")
    cls = Class(id=uuid.uuid4(), name="编辑班", teacher_id=teacher.id,
                invite_code=tag.upper(), stage_mode="guided")
    db.add(cls)
    await db.flush()
    student = await make_user(f"se_{tag}", name="张三", class_id=cls.id)
    student.original_class = "高二3班"
    await db.flush()
    return f"te_{tag}", student, tag


@pytest.mark.asyncio
async def test_teacher_edits_name_class_and_username(client, db, make_user):
    teacher, student, tag = await _class_with_student(db, make_user)
    await login(client, teacher)

    resp = await client.patch(f"/api/teacher/students/{student.id}", json={
        "name": " 张珊 ", "original_class": "高二5班", "username": f"zs_{tag}",
    })
    assert resp.status_code == 200, resp.text
    assert resp.json() == {"id": str(student.id), "username": f"zs_{tag}",
                           "name": "张珊", "original_class": "高二5班"}

    client.cookies.clear()
    assert (await client.post("/api/auth/login", json={"username": f"se_{tag}", "password": "pw123456"})).status_code == 401
    await login(client, f"zs_{tag}")


@pytest.mark.asyncio
async def test_partial_edit_and_clearing_class(client, db, make_user):
    teacher, student, tag = await _class_with_student(db, make_user)
    await login(client, teacher)

    resp = await client.patch(f"/api/teacher/students/{student.id}", json={"original_class": "  "})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["original_class"] is None
    assert body["name"] == "张三" and body["username"] == f"se_{tag}"


@pytest.mark.asyncio
async def test_username_must_be_free_and_valid(client, db, make_user):
    teacher, student, tag = await _class_with_student(db, make_user)
    await make_user(f"taken_{tag}")
    await login(client, teacher)

    taken = await client.patch(f"/api/teacher/students/{student.id}", json={"username": f"taken_{tag}"})
    assert taken.status_code == 400
    assert "已存在" in taken.json()["detail"]

    for bad in ["ab", "有中文", "has space"]:
        r = await client.patch(f"/api/teacher/students/{student.id}", json={"username": bad})
        assert r.status_code == 422, bad


@pytest.mark.asyncio
async def test_name_cannot_be_blank_and_class_has_length_limit(client, db, make_user):
    teacher, student, _ = await _class_with_student(db, make_user)
    await login(client, teacher)

    assert (await client.patch(f"/api/teacher/students/{student.id}", json={"name": "   "})).status_code == 422
    assert (await client.patch(f"/api/teacher/students/{student.id}", json={"original_class": "班" * 21})).status_code == 422


@pytest.mark.asyncio
async def test_other_teacher_cannot_edit(client, db, make_user):
    _, student, tag = await _class_with_student(db, make_user)
    await make_user(f"other_{tag}", role="teacher")
    await login(client, f"other_{tag}")

    resp = await client.patch(f"/api/teacher/students/{student.id}", json={"name": "篡改"})
    assert resp.status_code == 403
