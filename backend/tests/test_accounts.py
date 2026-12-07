import uuid
import pytest
from sqlalchemy import select
from app.models.models import Class, User
from tests.conftest import login


async def _make_class(db, teacher):
    cls = Class(id=uuid.uuid4(), name="科创一班", teacher_id=teacher.id,
                invite_code=uuid.uuid4().hex[:6].upper(), stage_mode="guided")
    db.add(cls)
    await db.flush()
    return cls


@pytest.mark.asyncio
async def test_teacher_imports_students_into_class(client, db, make_user):
    teacher = await make_user("t_import", role="teacher")
    cls = await _make_class(db, teacher)
    await make_user("taken")  # already exists
    await login(client, "t_import")

    lines = "\n".join([
        "zhangsan 张三 高二3班",
        "lisi 李四",
        "",
        "taken 重名",
        "zhangsan 重复",
        "bad!name 坏名字",
        "onlyusername",
    ])
    resp = await client.post(f"/api/teacher/classes/{cls.id}/students/import", json={"lines": lines})
    assert resp.status_code == 200, resp.text
    data = resp.json()

    created = {c["username"]: c for c in data["created"]}
    assert set(created) == {"zhangsan", "lisi"}
    assert created["zhangsan"]["name"] == "张三"
    assert len(created["zhangsan"]["password"]) == 8
    assert {s["line"] for s in data["skipped"]} == {"taken 重名", "zhangsan 重复", "bad!name 坏名字", "onlyusername"}
    assert all(s["reason"] for s in data["skipped"])

    zs = (await db.execute(select(User).where(User.username == "zhangsan"))).scalar_one()
    assert zs.role == "student"
    assert zs.class_id == cls.id
    assert zs.original_class == "高二3班"

    # the returned password works
    await client.post("/api/auth/logout")
    await login(client, "zhangsan", created["zhangsan"]["password"])

    # the class student list now includes them, with usernames, and no password
    await client.post("/api/auth/logout")
    await login(client, "t_import")
    students = (await client.get(f"/api/teacher/classes/{cls.id}/students")).json()
    assert {s["username"] for s in students} == {"zhangsan", "lisi"}
    assert all("password" not in s for s in students)


@pytest.mark.asyncio
async def test_import_forbidden_for_other_teacher_and_students(client, db, make_user):
    owner = await make_user("t_owner", role="teacher")
    cls = await _make_class(db, owner)
    await make_user("t_other", role="teacher")
    await make_user("stu_x")

    await login(client, "t_other")
    resp = await client.post(f"/api/teacher/classes/{cls.id}/students/import", json={"lines": "aaa 甲"})
    assert resp.status_code == 403

    await client.post("/api/auth/logout")
    await login(client, "stu_x")
    resp = await client.post(f"/api/teacher/classes/{cls.id}/students/import", json={"lines": "aaa 甲"})
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_teacher_resets_student_password(client, db, make_user):
    owner = await make_user("t_reset", role="teacher")
    cls = await _make_class(db, owner)
    stu = await make_user("stu_reset", "oldpass1", class_id=cls.id)
    await make_user("t_stranger", role="teacher")

    await login(client, "t_stranger")
    resp = await client.post(f"/api/teacher/students/{stu.id}/reset-password")
    assert resp.status_code == 403

    await client.post("/api/auth/logout")
    await login(client, "t_reset")
    resp = await client.post(f"/api/teacher/students/{stu.id}/reset-password")
    assert resp.status_code == 200
    new_pw = resp.json()["password"]
    assert len(new_pw) == 8

    await client.post("/api/auth/logout")
    await login(client, "stu_reset", new_pw)
