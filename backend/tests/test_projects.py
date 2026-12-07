import io
import pytest
from httpx import AsyncClient
from tests.conftest import login


@pytest.mark.asyncio
async def test_full_project_lifecycle(client: AsyncClient, make_user):
    """End-to-end: register → create project → update stage content twice → submit."""

    # 1. Register a student
    await make_user("e2e", name="E2E学生")
    await login(client, "e2e")

    # 2. Create a project
    proj_resp = await client.post("/api/projects", json={"title": "E2E测试项目"})
    assert proj_resp.status_code == 201, proj_resp.text
    project = proj_resp.json()
    project_id = project["id"]
    assert project["invite_code"] is not None
    assert len(project["members"]) == 1

    # 3. List projects — should include the new one
    list_resp = await client.get("/api/projects")
    assert list_resp.status_code == 200
    projects = list_resp.json()["projects"]
    assert any(p["id"] == project_id for p in projects)

    # 4. Get stage 1 — should have access field
    stage1_resp = await client.get(f"/api/projects/{project_id}/stages/1")
    assert stage1_resp.status_code == 200, stage1_resp.text
    stage1 = stage1_resp.json()
    assert stage1["stage_number"] == 1
    assert stage1["status"] == "in_progress"
    assert "access" in stage1
    assert stage1["access"]["allowed"] is True

    # 5. First save — creates version snapshot (revision_count 0 → 1)
    content1 = {
        "phenomenon": "课堂参与度低",
        "affected_group": "初中生",
        "severity": "中",
        "summary": "学生不敢提问",
    }
    save1_resp = await client.put(
        f"/api/projects/{project_id}/stages/1/content",
        json={"content": content1, "change_reason": "初次填写"},
    )
    assert save1_resp.status_code == 200, save1_resp.text

    # Verify stage revision_count = 1
    stage1_after = (await client.get(f"/api/projects/{project_id}/stages/1")).json()
    assert stage1_after["revision_count"] == 1

    # Verify version snapshot exists
    versions_resp = await client.get(f"/api/projects/{project_id}/stages/1/versions")
    assert versions_resp.status_code == 200
    versions = versions_resp.json()
    assert len(versions) == 1
    assert versions[0]["version_num"] == 1

    # 6. Second save — revision_count → 2, stage_revision timeline entry written
    content2 = {**content1, "phenomenon": "课堂提问频率极低，平均每节课不到2次"}
    save2_resp = await client.put(
        f"/api/projects/{project_id}/stages/1/content",
        json={"content": content2, "change_reason": "细化现象描述"},
    )
    assert save2_resp.status_code == 200, save2_resp.text

    stage1_after2 = (await client.get(f"/api/projects/{project_id}/stages/1")).json()
    assert stage1_after2["revision_count"] == 2

    versions2 = (await client.get(f"/api/projects/{project_id}/stages/1/versions")).json()
    assert len(versions2) == 2

    # Timeline should have a stage_revision entry
    timeline_resp = await client.get(f"/api/projects/{project_id}/timeline?stage=1")
    assert timeline_resp.status_code == 200
    timeline = timeline_resp.json()
    revision_entries = [e for e in timeline if e["entry_type"] == "stage_revision"]
    assert len(revision_entries) >= 1

    # 7. Submit stage 1
    submit_resp = await client.post(
        f"/api/projects/{project_id}/stages/1/submit",
        json={},
    )
    assert submit_resp.status_code == 200, submit_resp.text
    assert submit_resp.json()["ok"] is True

    stage1_submitted = (await client.get(f"/api/projects/{project_id}/stages/1")).json()
    assert stage1_submitted["status"] == "submitted"


@pytest.mark.asyncio
async def test_invite_code_join(client: AsyncClient, make_user):
    """Same student cannot join their own project a second time."""

    # Register owner
    await make_user("owner", name="项目所有者")
    await login(client, "owner")
    proj = (await client.post("/api/projects", json={"title": "小组项目"})).json()
    project_id = proj["id"]
    invite_code = proj["invite_code"]
    assert invite_code is not None

    # Trying to join own project returns 400 — already a member
    join_self_resp = await client.post("/api/projects/join", json={"invite_code": invite_code})
    assert join_self_resp.status_code == 400
    assert "已经是" in join_self_resp.json()["detail"]


@pytest.mark.asyncio
async def test_file_upload(client: AsyncClient, make_user, tmp_path):
    """File upload creates a DB record and is returned in the file listing."""
    from app.config import settings

    # Redirect uploads to a temp directory for this test
    original_dir = settings.upload_dir
    settings.upload_dir = str(tmp_path)
    try:
        await make_user("filetest", name="文件上传测试")
        await login(client, "filetest")
        proj = (await client.post("/api/projects", json={"title": "文件测试项目"})).json()
        project_id = proj["id"]

        # Upload a minimal valid PNG (1×1 pixel)
        tiny_png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00"
            b"\x00\x01\x01\x00\x05\x18\xd1N\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        upload_resp = await client.post(
            f"/api/projects/{project_id}/files?stage_number=1",
            files={"file": ("test.png", io.BytesIO(tiny_png), "image/png")},
        )
        assert upload_resp.status_code == 200, upload_resp.text
        file_info = upload_resp.json()
        assert file_info["original_name"] == "test.png"

        # List files — should include the uploaded one
        files_resp = await client.get(f"/api/projects/{project_id}/files?stage_number=1")
        assert files_resp.status_code == 200
        files = files_resp.json()
        assert len(files) >= 1
        assert any(f["original_name"] == "test.png" for f in files)
    finally:
        settings.upload_dir = original_dir
