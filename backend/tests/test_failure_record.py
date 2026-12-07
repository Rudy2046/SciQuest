import pytest
from tests.conftest import login


async def _project(client, username):
    await login(client, username)
    resp = await client.post("/api/projects", json={"title": "失败记录项目"})
    assert resp.status_code == 201, resp.text
    return resp.json()["id"]


@pytest.mark.asyncio
async def test_member_records_failure_and_sees_it_in_timeline(client, make_user):
    await make_user("fr_owner")
    pid = await _project(client, "fr_owner")

    resp = await client.post(f"/api/projects/{pid}/timeline/failure", json={
        "stage_number": 2, "content": "按 AI 建议换了光照，绿豆还是不发芽",
        "ai_message": "可以试试控制光照强度",
    })
    assert resp.status_code == 201, resp.text

    entries = (await client.get(f"/api/projects/{pid}/timeline?stage=2")).json()
    failures = [e for e in entries if e["entry_type"] == "failure_record"]
    assert len(failures) == 1
    assert failures[0]["content"] == "按 AI 建议换了光照，绿豆还是不发芽"
    assert failures[0]["metadata_"]["ai_message"] == "可以试试控制光照强度"
    assert failures[0]["created_by"] is not None


@pytest.mark.asyncio
async def test_non_member_cannot_record_failure(client, make_user):
    await make_user("fr_owner2")
    await make_user("fr_outsider")
    pid = await _project(client, "fr_owner2")

    client.cookies.clear()
    await login(client, "fr_outsider")
    resp = await client.post(f"/api/projects/{pid}/timeline/failure",
                             json={"stage_number": 1, "content": "不该写进去"})
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_failure_record_rejects_blank_content_and_bad_stage(client, make_user):
    await make_user("fr_owner3")
    pid = await _project(client, "fr_owner3")

    blank = await client.post(f"/api/projects/{pid}/timeline/failure",
                              json={"stage_number": 1, "content": "   "})
    assert blank.status_code == 422
    bad_stage = await client.post(f"/api/projects/{pid}/timeline/failure",
                                  json={"stage_number": 9, "content": "第九步"})
    assert bad_stage.status_code == 422
