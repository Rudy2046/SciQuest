import pytest
from tests.conftest import login


@pytest.mark.asyncio
async def test_register_endpoint_is_gone(client):
    resp = await client.post("/api/auth/register", json={
        "name": "x", "email": "x@test.com", "password": "pw", "role": "teacher",
    })
    assert resp.status_code in (404, 405)


@pytest.mark.asyncio
async def test_login_with_username(client, make_user):
    await make_user("wangwu", "pw123456", role="teacher")
    resp = await login(client, "wangwu", "pw123456")
    assert "token" in resp.cookies
    assert resp.json()["username"] == "wangwu"


@pytest.mark.asyncio
async def test_login_with_email(client, make_user):
    await make_user("zhaosi", "pw123456", email="zhaosi@test.com")
    resp = await client.post("/api/auth/login", json={"username": "zhaosi@test.com", "password": "pw123456"})
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_login_wrong_password_returns_401(client, make_user):
    await make_user("zhaoliu", "correct1")
    resp = await client.post("/api/auth/login", json={"username": "zhaoliu", "password": "wrong"})
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_me_returns_current_user(client, make_user):
    await make_user("meuser")
    await login(client, "meuser")
    resp = await client.get("/api/auth/me")
    assert resp.status_code == 200
    assert resp.json()["username"] == "meuser"


@pytest.mark.asyncio
async def test_me_without_cookie_returns_401(client):
    resp = await client.get("/api/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_change_password(client, make_user):
    await make_user("chpw", "oldpass1")
    await login(client, "chpw", "oldpass1")

    bad = await client.post("/api/auth/change-password", json={"old_password": "nope", "new_password": "newpass1"})
    assert bad.status_code == 400

    short = await client.post("/api/auth/change-password", json={"old_password": "oldpass1", "new_password": "123"})
    assert short.status_code == 422

    ok = await client.post("/api/auth/change-password", json={"old_password": "oldpass1", "new_password": "newpass1"})
    assert ok.status_code == 200
    await login(client, "chpw", "newpass1")


@pytest.mark.asyncio
async def test_ensure_initial_teacher_is_idempotent(db):
    from sqlalchemy import select, func, update
    from app.models.models import User
    from app.services.bootstrap import ensure_initial_teacher

    # Other tests commit teachers; hide them inside this test's rolled-back transaction.
    await db.execute(update(User).where(User.role == "teacher").values(role="mentor"))

    await ensure_initial_teacher(db, "boss", "bosspass1", "指导老师")
    await ensure_initial_teacher(db, "boss2", "bosspass2", "另一个")
    count = (await db.execute(select(func.count()).select_from(User).where(User.role == "teacher"))).scalar()
    assert count == 1
    teacher = (await db.execute(select(User).where(User.role == "teacher"))).scalar_one()
    assert teacher.username == "boss"


# 问题 5：超过 72 字节的密码不能让登录报 500

@pytest.mark.asyncio
async def test_login_with_over_72_byte_password_is_401(client, make_user):
    await make_user("long_pw_user")
    resp = await client.post("/api/auth/login", json={"username": "long_pw_user", "password": "密" * 30})
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_change_password_rejects_over_72_bytes(client, make_user):
    await make_user("long_pw_change")
    await login(client, "long_pw_change")
    resp = await client.post("/api/auth/change-password",
                             json={"old_password": "pw123456", "new_password": "a" * 73})
    assert resp.status_code == 400
    assert "72" in resp.json()["detail"]
