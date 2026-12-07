from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, insert
from pydantic import BaseModel
import uuid
import datetime

from app.api.deps import get_current_user, get_db
from app.models.models import User, LearningProgress

router = APIRouter(prefix="/api/learning", tags=["learning"])

MODULES: dict = {
    "scientific_method": {
        "key": "scientific_method",
        "title": "科学方法论",
        "stage_hint": [1, 2],
        "summary": "了解科创项目的基本研究方法：观察、提问、假设、实验、分析、结论。",
        "sections": [
            {
                "heading": "什么是科学方法",
                "body": (
                    "科学方法是一套系统的思考框架，帮助我们从现象出发，通过观察和实验，得出可验证的结论。"
                    "科创项目的核心不是找到正确答案，而是培养提问和验证的能力。"
                ),
            },
            {
                "heading": "五步研究循环",
                "body": (
                    "① 观察现象 → ② 提出问题 → ③ 建立假设 → ④ 设计实验 → ⑤ 分析数据与结论。"
                    "这五步不是线性的——在实验过程中你可能发现假设需要修正，这是正常的科学探索过程。"
                ),
            },
            {
                "heading": "好问题的三个标准",
                "body": (
                    "1. 可测量：能设计实验或调查来检验。"
                    "2. 有边界：范围清晰，不是「解决世界饥饿问题」。"
                    "3. 真实存在：身边真的有这个现象或困扰。"
                ),
            },
        ],
        "quiz": [
            {
                "q": "科学方法的核心目的是什么？",
                "options": ["找到唯一正确答案", "培养提问和验证能力", "快速完成项目报告", "证明老师的理论是对的"],
                "answer": 1,
            },
            {
                "q": "以下哪个问题最符合好问题的标准？",
                "options": [
                    "如何解决全球气候变化？",
                    "学校食堂排队时间与就餐人数是否有规律？",
                    "为什么人生是痛苦的？",
                    "宇宙是怎么诞生的？",
                ],
                "answer": 1,
            },
            {
                "q": "实验过程中发现假设不成立，应该怎么做？",
                "options": ["修改数据让假设成立", "放弃项目", "修正假设重新实验", "不写进报告"],
                "answer": 2,
            },
        ],
    },
    "root_cause": {
        "key": "root_cause",
        "title": "根因分析",
        "stage_hint": [2],
        "summary": "学会用五个为什么和鱼骨图找到问题的深层原因，而不是只看表面现象。",
        "sections": [
            {
                "heading": "表面问题 vs 根本原因",
                "body": (
                    "很多项目失败，是因为解决了症状而不是根因。"
                    "比如「教室很吵」是表象，根因可能是「课间时间短导致学生需要利用上课时间传递信息」。"
                ),
            },
            {
                "heading": "五个为什么（5 Whys）",
                "body": (
                    "从现象出发，连续问五次为什么，每次用上一个答案作为新的问题。"
                    "通常在第3-5个为什么时，才会触达真正的根因。不用强迫问满五次——找到根因就停。"
                ),
            },
            {
                "heading": "鱼骨图（因果图）",
                "body": (
                    "当原因有多个维度时，用鱼骨图整理：主刺是核心问题，支刺是各类原因（人、机、料、法、环）。"
                    "适合团队讨论，把所有可能原因都列出来，再筛选最关键的。"
                ),
            },
        ],
        "quiz": [
            {
                "q": "五个为什么的核心目的是什么？",
                "options": ["问满五次", "找到深层根本原因", "证明问题不可解决", "增加报告字数"],
                "answer": 1,
            },
            {
                "q": "鱼骨图最适合哪种场景？",
                "options": ["原因单一时", "原因有多个维度时", "实验结果分析时", "展示演讲时"],
                "answer": 1,
            },
            {
                "q": "以下哪个是根本原因而不是表象？",
                "options": [
                    "学生不喜欢上学",
                    "学校规定不允许带手机",
                    "课间10分钟内学生无法与其他班同学沟通，导致信息断层",
                    "教室里很吵",
                ],
                "answer": 2,
            },
        ],
    },
    "prototype_thinking": {
        "key": "prototype_thinking",
        "title": "原型思维",
        "stage_hint": [3, 4],
        "summary": "用最低成本快速验证想法——纸板、草图、问卷都是原型，不要等到完美才开始测试。",
        "sections": [
            {
                "heading": "原型不是最终产品",
                "body": (
                    "原型的目的是快速暴露问题，不是展示技术能力。"
                    "一个15分钟画出来的草图，如果能让你发现方向错了，它的价值远超花三周写出来的代码。"
                ),
            },
            {
                "heading": "低保真 vs 高保真",
                "body": (
                    "低保真原型：纸质草图、流程图、问卷、访谈脚本。成本低，适合早期验证核心假设。"
                    "高保真原型：可交互的App、实物模型、数据采集系统。成本高，适合验证体验和技术可行性。"
                    "先做低保真，验证后再做高保真。"
                ),
            },
            {
                "heading": "测试原型的方法",
                "body": (
                    "把原型放到真实用户面前，观察他们的反应，不要解释或引导。"
                    "记录：他们在哪里卡住了？他们误解了什么？他们觉得哪里有用？"
                    "根据观察修改，而不是根据他们说的。"
                ),
            },
        ],
        "quiz": [
            {
                "q": "制作原型最重要的目的是什么？",
                "options": ["展示精美的设计", "快速暴露和验证假设", "证明技术能力", "获得老师的认可"],
                "answer": 1,
            },
            {
                "q": "在早期阶段，最推荐使用哪种原型？",
                "options": ["高保真可交互App", "3D打印实物模型", "纸质草图或流程图", "完整的代码系统"],
                "answer": 2,
            },
            {
                "q": "测试原型时，最应该关注什么？",
                "options": [
                    "用户说好用还是不好用",
                    "观察用户在哪里卡住或误解",
                    "原型有没有bug",
                    "用户是否喜欢颜色搭配",
                ],
                "answer": 1,
            },
        ],
    },
    "data_basics": {
        "key": "data_basics",
        "title": "数据收集与分析基础",
        "stage_hint": [5, 6],
        "summary": "如何设计数据收集方案、避免常见偏差、用简单统计分析支撑你的结论。",
        "sections": [
            {
                "heading": "数据收集的三个原则",
                "body": (
                    "① 样本量够大：越多越好，至少30个才有统计意义。"
                    "② 来源多样：不要只问你的朋友，要覆盖不同背景的目标用户。"
                    "③ 记录原始数据：不要只记录结论，保留原始问卷和观察记录。"
                ),
            },
            {
                "heading": "常见数据偏差",
                "body": (
                    "确认偏差：只收集支持自己观点的数据。"
                    "幸存者偏差：只研究成功案例忽略失败案例。"
                    "选择偏差：样本群体不代表真实目标用户。"
                    "避免方法：提前写下什么结果会推翻我的假设，然后主动去找这些数据。"
                ),
            },
            {
                "heading": "简单分析方法",
                "body": (
                    "平均数：了解总体水平，但会被极端值带偏。"
                    "中位数：更能代表典型情况。"
                    "对比：实验组 vs 对照组，有没有控制变量？"
                    "趋势：数据随时间或条件变化的规律。"
                    "不需要复杂统计——清晰的图表和真实的数据比花哨的分析更有说服力。"
                ),
            },
        ],
        "quiz": [
            {
                "q": "以下哪种情况最可能导致数据偏差？",
                "options": [
                    "调查了100名不同年级的学生",
                    "只在自己的朋友圈里发问卷",
                    "同时记录支持和反对的数据",
                    "保留了所有原始问卷",
                ],
                "answer": 1,
            },
            {
                "q": "为什么中位数有时比平均数更能反映真实情况？",
                "options": [
                    "中位数计算更简单",
                    "中位数不受极端值影响",
                    "平均数需要复杂公式",
                    "中位数总是更大",
                ],
                "answer": 1,
            },
            {
                "q": "做实验时，控制变量的目的是什么？",
                "options": [
                    "让实验看起来更专业",
                    "确保只有一个因素在变化，结果才能归因准确",
                    "减少实验次数",
                    "让数据更好看",
                ],
                "answer": 1,
            },
        ],
    },
    "presentation_skills": {
        "key": "presentation_skills",
        "title": "科创展示技巧",
        "stage_hint": [7],
        "summary": "如何在5分钟内讲清楚你的项目：结构、视觉、问答三个关键。",
        "sections": [
            {
                "heading": "黄金展示结构",
                "body": (
                    "① 问题（30秒）：这个问题为什么重要？谁有这个困扰？"
                    "② 方案（1分钟）：你做了什么？怎么做的？"
                    "③ 证据（2分钟）：数据说什么？原型测试结果？"
                    "④ 反思（30秒）：什么没按计划走？你学到了什么？"
                    "⑤ 下一步（30秒）：如果继续，你会做什么？"
                ),
            },
            {
                "heading": "视觉呈现要点",
                "body": (
                    "每张幻灯片只有一个核心信息。"
                    "数据用图表而不是表格。"
                    "用照片记录实验过程，比文字更有说服力。"
                    "字体不小于24pt，评委席距离通常5米以上。"
                ),
            },
            {
                "heading": "应对评委提问",
                "body": (
                    "不知道就说不知道——这是个好问题，我们还没研究到这一步，如果继续做我会用X方法探索。"
                    "被质疑时不要防御——谢谢您的观点，我们的数据显示……但您说的这个局限确实存在。"
                    "提前准备3个你最怕被问到的问题，并练习回答。"
                ),
            },
        ],
        "quiz": [
            {
                "q": "5分钟展示中，哪个部分应该占用最多时间？",
                "options": ["介绍团队成员", "展示证据和数据", "致谢", "解释为什么选这个主题"],
                "answer": 1,
            },
            {
                "q": "评委问了你不知道答案的问题，最好的应对是？",
                "options": [
                    "编造一个听起来合理的答案",
                    "说这超出了本次研究范围，然后说明如何继续探索",
                    "沉默等待",
                    "说这个问题不重要",
                ],
                "answer": 1,
            },
            {
                "q": "以下哪种幻灯片设计最有效？",
                "options": [
                    "每页包含所有相关信息，字越多越好",
                    "每页一个核心信息，配合图表或照片",
                    "全部用文字，不用图表",
                    "用复杂的动画效果吸引注意力",
                ],
                "answer": 1,
            },
        ],
    },
}


@router.get("/modules")
async def list_modules(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    progress_result = await db.execute(
        select(LearningProgress).where(LearningProgress.user_id == current_user.id)
    )
    progress_map = {p.module_key: p for p in progress_result.scalars().all()}

    return [
        {
            "key": m["key"],
            "title": m["title"],
            "stage_hint": m["stage_hint"],
            "summary": m["summary"],
            "section_count": len(m["sections"]),
            "quiz_count": len(m["quiz"]),
            "completed": progress_map.get(m["key"]) is not None and progress_map[m["key"]].completed,
            "score": progress_map[m["key"]].score if progress_map.get(m["key"]) else None,
        }
        for m in MODULES.values()
    ]


@router.get("/modules/{key}")
async def get_module(
    key: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    module = MODULES.get(key)
    if not module:
        raise HTTPException(status_code=404, detail="模块不存在")

    progress_result = await db.execute(
        select(LearningProgress).where(
            LearningProgress.user_id == current_user.id,
            LearningProgress.module_key == key,
        )
    )
    progress = progress_result.scalar_one_or_none()

    return {
        **{k: v for k, v in module.items() if k != "quiz"},
        "quiz": [{"q": q["q"], "options": q["options"]} for q in module["quiz"]],
        "completed": progress is not None and progress.completed,
        "score": progress.score if progress else None,
    }


class QuizSubmit(BaseModel):
    answers: list[int]


@router.post("/modules/{key}/complete")
async def complete_module(
    key: str,
    body: QuizSubmit,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    module = MODULES.get(key)
    if not module:
        raise HTTPException(status_code=404, detail="模块不存在")

    quiz = module["quiz"]
    if len(body.answers) != len(quiz):
        raise HTTPException(status_code=400, detail="答案数量不匹配")

    correct = sum(1 for i, q in enumerate(quiz) if body.answers[i] == q["answer"])
    score = round(correct / len(quiz) * 100)
    passed = correct >= (len(quiz) * 2 + 2) // 3  # ceil(2/3)

    existing = await db.execute(
        select(LearningProgress).where(
            LearningProgress.user_id == current_user.id,
            LearningProgress.module_key == key,
        )
    )
    prog = existing.scalar_one_or_none()

    now = datetime.datetime.now(datetime.timezone.utc)
    if prog:
        prog.score = max(prog.score or 0, score)
        if passed and not prog.completed:
            prog.completed = True
            prog.completed_at = now
        await db.commit()
    else:
        await db.execute(
            insert(LearningProgress).values(
                id=uuid.uuid4(),
                user_id=current_user.id,
                module_key=key,
                completed=passed,
                score=score,
                completed_at=now if passed else None,
            )
        )
        await db.commit()

    return {
        "correct": correct,
        "total": len(quiz),
        "score": score,
        "passed": passed,
        "correct_answers": [q["answer"] for q in quiz],
    }
