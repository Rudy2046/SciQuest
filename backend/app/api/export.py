import uuid
import html
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.api.deps import get_current_user, get_db
from app.models.models import User, Project, Stage, StageVersion, TimelineEntry
from app.api.stages import _assert_member

router = APIRouter(prefix="/api", tags=["export"])

STAGE_NAMES = {
    1: "问题发现", 2: "深入理解", 3: "探索方案",
    4: "方案设计", 5: "动手实践", 6: "测试评估", 7: "展示交流",
}


def _fmt_dt(dt) -> str:
    if dt is None:
        return "—"
    return dt.strftime("%Y-%m-%d %H:%M")


def _content_to_text(content: dict) -> str:
    if not content:
        return "（无内容）"
    lines = []
    for k, v in content.items():
        if k.startswith("_"):
            continue
        if v:
            lines.append(f"• {k}：{v}")
    return "\n".join(lines) if lines else "（无内容）"


@router.get("/projects/{project_id}/export/iteration-report", response_class=HTMLResponse)
async def export_iteration_report(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _assert_member(db, project_id, current_user.id)

    # Get project
    proj_result = await db.execute(select(Project).where(Project.id == project_id))
    project = proj_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Get all stage versions
    versions_result = await db.execute(
        select(StageVersion)
        .where(StageVersion.project_id == project_id)
        .order_by(StageVersion.stage_number, StageVersion.version_num)
    )
    all_versions = versions_result.scalars().all()

    # Group versions by stage
    versions_by_stage: dict[int, list] = {i: [] for i in range(1, 8)}
    for v in all_versions:
        versions_by_stage[v.stage_number].append(v)

    # Get current stage content
    stages_result = await db.execute(
        select(Stage)
        .where(Stage.project_id == project_id)
        .order_by(Stage.stage_number)
    )
    stages = {s.stage_number: s for s in stages_result.scalars().all()}

    # Get all timeline entries
    timeline_result = await db.execute(
        select(TimelineEntry)
        .where(TimelineEntry.project_id == project_id)
        .order_by(TimelineEntry.created_at)
    )
    all_entries = timeline_result.scalars().all()

    revision_entries = [e for e in all_entries if e.entry_type == "stage_revision"]
    failure_entries = [e for e in all_entries if e.entry_type in ("failure_record", "bug_fix")]

    title = html.escape(project.title or "未命名项目")

    # Section 1: Version history per stage
    version_html = ""
    for stage_num in range(1, 8):
        stage_name = STAGE_NAMES[stage_num]
        versions = versions_by_stage[stage_num]
        current_stage = stages.get(stage_num)

        if not versions and (not current_stage or not current_stage.content):
            continue

        version_html += f'<div class="stage-block"><h3>第{stage_num}步 · {stage_name}</h3>'

        for v in versions:
            reason = f'（修改原因：{html.escape(v.change_reason)}）' if v.change_reason else ''
            version_html += f'''
            <div class="version-card">
              <div class="version-meta">v{v.version_num} · {_fmt_dt(v.created_at)} {reason}</div>
              <pre class="version-content">{html.escape(_content_to_text(v.content))}</pre>
            </div>'''

        if current_stage and current_stage.content:
            rev = current_stage.revision_count
            version_html += f'''
            <div class="version-card current">
              <div class="version-meta">v{rev + 1}（当前版本）</div>
              <pre class="version-content">{html.escape(_content_to_text(current_stage.content))}</pre>
            </div>'''

        version_html += '</div>'

    # Section 2: Spiral timeline
    timeline_html = ""
    if revision_entries:
        for e in revision_entries:
            meta = e.metadata_ or {}
            trigger = f'（从第{meta["triggered_from_stage"]}步触发）' if "triggered_from_stage" in meta else ""
            timeline_html += f'''
            <div class="timeline-item revision">
              <span class="tl-time">{_fmt_dt(e.created_at)}</span>
              <span class="tl-stage">第{e.stage_number}步</span>
              <span class="tl-content">{html.escape(e.content)} {trigger}</span>
            </div>'''
    else:
        timeline_html = '<p class="empty">暂无跨步回溯记录。</p>'

    # Section 3: Failures and fixes
    failure_html = ""
    if failure_entries:
        failures = [e for e in failure_entries if e.entry_type == "failure_record"]
        fixes = [e for e in failure_entries if e.entry_type == "bug_fix"]
        failure_html += f'<p class="summary-stat">共记录 {len(failures)} 次失败，{len(fixes)} 次修复</p>'
        for e in failure_entries:
            css_class = "failure" if e.entry_type == "failure_record" else "fix"
            label = "失败记录" if e.entry_type == "failure_record" else "修复记录"
            failure_html += f'''
            <div class="timeline-item {css_class}">
              <span class="tl-time">{_fmt_dt(e.created_at)}</span>
              <span class="tl-label">{label}</span>
              <span class="tl-stage">第{e.stage_number}步</span>
              <span class="tl-content">{html.escape(e.content)}</span>
            </div>'''
    else:
        failure_html = '<p class="empty">暂无失败/修复记录。</p>'

    total_revisions = len(all_versions)
    days = 0
    if all_entries:
        t0 = min(e.created_at for e in all_entries if e.created_at)
        t1 = max(e.created_at for e in all_entries if e.created_at)
        days = (t1 - t0).days

    generated_at = _fmt_dt(datetime.now())

    html_doc = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>{title} · 迭代报告</title>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{ font-family: "PingFang SC", "Microsoft YaHei", sans-serif; color: #111827; background: #fff; padding: 40px; max-width: 900px; margin: 0 auto; }}
  h1 {{ font-size: 24px; font-weight: 700; margin-bottom: 4px; }}
  .meta {{ font-size: 13px; color: #6B7280; margin-bottom: 32px; }}
  h2 {{ font-size: 18px; font-weight: 600; margin: 32px 0 12px; padding-bottom: 6px; border-bottom: 2px solid #E5E7EB; }}
  h3 {{ font-size: 14px; font-weight: 600; color: #1D4ED8; margin-bottom: 8px; }}
  .stage-block {{ margin-bottom: 24px; }}
  .version-card {{ border: 1px solid #E5E7EB; border-radius: 8px; padding: 10px 14px; margin-bottom: 8px; }}
  .version-card.current {{ border-color: #1D4ED8; background: #EFF6FF; }}
  .version-meta {{ font-size: 11px; color: #6B7280; margin-bottom: 4px; }}
  .version-content {{ font-size: 12px; color: #374151; white-space: pre-wrap; line-height: 1.6; }}
  .timeline-item {{ display: flex; gap: 12px; align-items: baseline; padding: 8px 0; border-bottom: 1px solid #F3F4F6; font-size: 12px; flex-wrap: wrap; }}
  .tl-time {{ color: #9CA3AF; flex-shrink: 0; }}
  .tl-stage {{ color: #6B7280; flex-shrink: 0; }}
  .tl-content {{ color: #374151; flex: 1; }}
  .tl-label {{ font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 4px; flex-shrink: 0; }}
  .failure .tl-label {{ background: #FEE2E2; color: #991B1B; }}
  .fix .tl-label {{ background: #EDE9FE; color: #5B21B6; }}
  .revision .tl-stage {{ background: #FEF3C7; color: #92400E; padding: 1px 6px; border-radius: 4px; }}
  .summary-stat {{ font-size: 13px; color: #374151; margin-bottom: 12px; }}
  .empty {{ font-size: 13px; color: #9CA3AF; }}
  .stat-row {{ display: flex; gap: 24px; margin-bottom: 24px; }}
  .stat {{ background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 16px; flex: 1; }}
  .stat-num {{ font-size: 24px; font-weight: 700; color: #1D4ED8; }}
  .stat-label {{ font-size: 11px; color: #6B7280; }}
  @media print {{ body {{ padding: 20px; }} }}
</style>
</head>
<body>

<h1>{title}</h1>
<p class="meta">迭代成长报告 · 生成时间：{generated_at} · 由 SciQuest 科创成长平台生成</p>

<div class="stat-row">
  <div class="stat"><div class="stat-num">{total_revisions}</div><div class="stat-label">总迭代次数</div></div>
  <div class="stat"><div class="stat-num">{len(revision_entries)}</div><div class="stat-label">跨步回溯次数</div></div>
  <div class="stat"><div class="stat-num">{len([e for e in failure_entries if e.entry_type == "failure_record"])}</div><div class="stat-label">记录失败次数</div></div>
  <div class="stat"><div class="stat-num">{days}</div><div class="stat-label">项目历时（天）</div></div>
</div>

<h2>一、版本对比报告</h2>
{version_html if version_html else '<p class="empty">暂无版本记录。</p>'}

<h2>二、螺旋成长时间线</h2>
{timeline_html}

<h2>三、失败与修复摘要</h2>
{failure_html}

</body>
</html>"""

    return HTMLResponse(content=html_doc, headers={
        "Content-Disposition": f'attachment; filename="iteration-report-{project_id}.html"'
    })
