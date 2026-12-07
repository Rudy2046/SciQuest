import uuid
import pytest
from app.api.stages import can_access_stage
from app.models.models import Class
from tests.conftest import login


# ── Rule table ──────────────────────────────────────────────

def test_free_mode_always_allows():
    assert can_access_stage("free", 5, "in_progress") == (True, None)


@pytest.mark.parametrize("prev", ["in_progress", "rejected"])
def test_guided_reminds_when_previous_not_submitted(prev):
    allowed, hint = can_access_stage("guided", 2, prev)
    assert allowed is True
    assert hint and "第1步" in hint


@pytest.mark.parametrize("prev", ["submitted", "approved"])
def test_guided_silent_when_previous_submitted(prev):
    assert can_access_stage("guided", 2, prev) == (True, None)


def test_first_stage_never_restricted():
    for mode in ("free", "guided", "strict"):
        assert can_access_stage(mode, 1, None) == (True, None)


@pytest.mark.parametrize("prev", ["in_progress", "submitted", "rejected"])
def test_strict_blocks_until_previous_approved(prev):
    allowed, hint = can_access_stage("strict", 3, prev)
    assert allowed is False
    assert hint and "第2步" in hint


def test_strict_allows_after_approval():
    assert can_access_stage("strict", 3, "approved") == (True, None)


# ── End to end through the API ──────────────────────────────

async def _setup(db, make_user, client, mode):
    tag = uuid.uuid4().hex[:6]
    teacher = await make_user(f"t_{tag}", role="teacher")
    cls = Class(id=uuid.uuid4(), name="模式班", teacher_id=teacher.id,
                invite_code=tag.upper(), stage_mode=mode)
    db.add(cls)
    await db.flush()
    await make_user(f"s_{tag}", class_id=cls.id)
    await login(client, f"s_{tag}")
    pid = (await client.post("/api/projects", json={"title": "模式项目"})).json()["id"]
    return pid, f"t_{tag}", f"s_{tag}"


async def _save(client, pid, n):
    r = await client.put(f"/api/projects/{pid}/stages/{n}/content",
                         json={"content": {"phenomenon": "有内容"}, "change_reason": "初稿"})
    assert r.status_code == 200, r.text


@pytest.mark.asyncio
async def test_guided_hint_disappears_after_submitting_previous(client, db, make_user):
    pid, _, _ = await _setup(db, make_user, client, "guided")

    before = (await client.get(f"/api/projects/{pid}/stages/2")).json()["access"]
    assert before["allowed"] is True and before["hint"]

    await _save(client, pid, 1)
    assert (await client.post(f"/api/projects/{pid}/stages/1/submit")).status_code == 200

    after = (await client.get(f"/api/projects/{pid}/stages/2")).json()["access"]
    assert after == {"allowed": True, "hint": None, "stage_mode": "guided"}


@pytest.mark.asyncio
async def test_strict_unlocks_only_after_teacher_approves(client, db, make_user):
    pid, teacher, student = await _setup(db, make_user, client, "strict")
    await _save(client, pid, 1)
    await client.post(f"/api/projects/{pid}/stages/1/submit")
    assert (await client.get(f"/api/projects/{pid}/stages/2")).json()["access"]["allowed"] is False

    client.cookies.clear()
    await login(client, teacher)
    assert (await client.post(f"/api/projects/{pid}/stages/1/approve", json={})).status_code == 200

    client.cookies.clear()
    await login(client, student)
    assert (await client.get(f"/api/projects/{pid}/stages/2")).json()["access"]["allowed"] is True


@pytest.mark.asyncio
async def test_submit_requires_saved_content(client, db, make_user):
    pid, _, _ = await _setup(db, make_user, client, "guided")
    r = await client.post(f"/api/projects/{pid}/stages/1/submit")
    assert r.status_code == 400
    assert (await client.get(f"/api/projects/{pid}/stages/1")).json()["status"] == "in_progress"


@pytest.mark.asyncio
async def test_resubmitting_approved_stage_keeps_it_approved(client, db, make_user):
    pid, teacher, student = await _setup(db, make_user, client, "strict")
    await _save(client, pid, 1)
    await client.post(f"/api/projects/{pid}/stages/1/submit")
    client.cookies.clear()
    await login(client, teacher)
    await client.post(f"/api/projects/{pid}/stages/1/approve", json={})
    client.cookies.clear()
    await login(client, student)

    assert (await client.post(f"/api/projects/{pid}/stages/1/submit")).status_code == 200
    assert (await client.get(f"/api/projects/{pid}/stages/1")).json()["status"] == "approved"


@pytest.mark.asyncio
async def test_project_reports_every_stage_status(client, db, make_user):
    pid, _, _ = await _setup(db, make_user, client, "guided")
    await _save(client, pid, 1)
    await client.post(f"/api/projects/{pid}/stages/1/submit")

    statuses = (await client.get(f"/api/projects/{pid}")).json()["stage_statuses"]
    assert statuses["1"] == "submitted"
    assert all(statuses[str(n)] == "in_progress" for n in range(2, 8))
