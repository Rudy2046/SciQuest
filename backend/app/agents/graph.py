from pathlib import Path
from typing import TypedDict

from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from langgraph.graph import StateGraph, START, END

from app.config import settings

PROMPTS_DIR = Path(__file__).parent / "prompts"


def load_prompt(stage_number: int) -> str:
    path = PROMPTS_DIR / f"stage_{stage_number}.txt"
    if path.exists():
        return path.read_text(encoding="utf-8")
    # Fallback generic prompt
    return (
        "你是一位科创导师，正在帮助一位中学生推进他们的科创项目。"
        "项目背景：项目名称：{project_title}，当前阶段内容：{stage_content}。"
        "请用提问的方式引导学生思考，不要直接给出答案。"
    )


def build_system_prompt(stage_number: int, context: dict) -> str:
    template = load_prompt(stage_number)
    return template.format_map({
        "project_title": context.get("project_title", "（未命名项目）"),
        "stage_content": context.get("stage_content", "（尚未填写）"),
        "stage_1_summary": context.get("stage_1_summary", "（尚未完成第一步）"),
        "revision_count": context.get("revision_count", 0),
    })


class AgentState(TypedDict):
    stage_number: int
    context: dict            # project_title / stage_content / stage_1_summary / revision_count
    messages: list[dict]     # [{role, content}, ...] including the current user message
    intent: str              # filled by future classify node; empty for now
    retrieved: str           # filled by future retrieve node; empty for now
    answer: str              # coach node accumulates the full reply here
    trajectory: str          # record_trajectory node's one-sentence summary


def _make_llm(streaming: bool = True) -> ChatOpenAI:
    """OpenAI-compatible chat model. Switch providers by changing the LLM_*
    vars in .env — no code change needed. `streaming=False` for one-shot
    calls like intent classification."""
    return ChatOpenAI(
        model=settings.llm_model,
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        max_tokens=800,
        streaming=streaming,
    )


CLASSIFY_LABELS = ("stuck", "propose", "off_topic", "normal")

INTENT_GUIDANCE = {
    "stuck": "\n\n[引导策略] 学生现在卡住了。把问题拆成更小的步骤，多给一点脚手架和例子，"
             "但仍然用提问推进，不要直接给出答案。",
    "propose": "\n\n[引导策略] 学生抛出了一个想法。帮他检验这个想法：追问依据、可行性，"
               "以及如何用实验或数据去验证。",
    "off_topic": "\n\n[引导策略] 学生有点跑题。先简短回应，再温和地把话题拉回到当前科创项目。",
}


def _last_user_message(state: AgentState) -> str:
    """Most recent 'user' message in state["messages"], or "" if none."""
    for m in reversed(state["messages"]):
        if m["role"] == "user":
            return m["content"]
    return ""


async def classify_intent_node(state: AgentState) -> AgentState:
    """Non-streaming call that labels the student's latest message as one of
    stuck / propose / off_topic / normal. Falls back to 'normal'."""
    last_user = _last_user_message(state)

    prompt = (
        "你是意图分类器。判断学生这句话属于以下哪一类，只输出一个英文标签，不要任何其它内容：\n"
        "- stuck：卡住了、不知道从哪开始、明确求助\n"
        "- propose：抛出一个想法或方案，想要验证\n"
        "- off_topic：闲聊或与科创项目无关\n"
        "- normal：正常推进\n\n"
        f"学生：{last_user}\n标签："
    )
    resp = await _make_llm(streaming=False).ainvoke([HumanMessage(content=prompt)])
    text = (resp.content or "").strip().lower()
    intent = "normal"
    for label in CLASSIFY_LABELS:
        if label in text:
            intent = label
            break
    return {**state, "intent": intent}


async def retrieve_context_node(state: AgentState) -> AgentState:
    """Pure, non-network, non-DB node: folds already-loaded context (stage
    progress, revision count, prior-step summary) into a short background
    string. Any DB-sourced data must already sit in state["context"] by the
    time the graph runs — this node never opens a DB session or calls an
    LLM, so it's safe to run outside a request/session lifecycle."""
    context = state["context"]
    stage_number = state["stage_number"]
    revision_count = context.get("revision_count", 0)

    parts = [f"该生第{stage_number}步已进行{revision_count}次修改"]
    stage_1_summary = context.get("stage_1_summary")
    if stage_1_summary:
        parts.append(f"第一步摘要：{stage_1_summary}")

    return {**state, "retrieved": "；".join(parts)}


async def coach_node(state: AgentState) -> AgentState:
    """Socratic coaching — the only streaming node in the graph.

    The SSE endpoint forwards only this node's LLM tokens (filtered by
    langgraph_node == 'coach' in astream_events)."""
    system = build_system_prompt(state["stage_number"], state["context"])
    system += INTENT_GUIDANCE.get(state.get("intent", ""), "")
    if state.get("retrieved"):
        system += f"\n\n[补充资料]\n{state['retrieved']}"

    lc_messages = [SystemMessage(content=system)]
    for m in state["messages"]:
        if m["role"] == "user":
            lc_messages.append(HumanMessage(content=m["content"]))
        elif m["role"] == "assistant":
            lc_messages.append(AIMessage(content=m["content"]))

    parts: list[str] = []
    async for chunk in _make_llm().astream(lc_messages):
        if chunk.content:
            parts.append(chunk.content)
    return {**state, "answer": "".join(parts)}


async def record_trajectory_node(state: AgentState) -> AgentState:
    """Non-streaming call, runs after coach: distills this turn (student's
    message + coach's answer) into one short sentence (<=30 Chinese chars)
    describing the student's 思路进展 for the thinking-trajectory timeline.

    Must stay non-streaming (.ainvoke, not .astream) — chat.py's SSE filter
    only forwards on_chat_model_stream events where langgraph_node == 'coach',
    but a stray streaming call here would still fire on_chat_model_start/end
    events under its own node name, and there's no reason to pay streaming
    overhead for a single short sentence anyway.

    This node's own LLM call is wrapped in a try/except: by the time it
    runs, the coach has already produced (and streamed) a successful
    answer, so a trajectory-summary failure (timeout, rate limit, provider
    hiccup) must degrade to an empty trajectory rather than raise and turn
    an otherwise-successful coaching turn into a client-visible error."""
    last_user = _last_user_message(state)

    prompt = (
        "你是学生思考轨迹记录员。根据下面这一轮对话，用一句话（不超过30个汉字）"
        "总结学生此刻的思路进展，不要客套话，不要标点堆砌，直接输出这句话：\n\n"
        f"学生：{last_user}\n"
        f"导师：{state.get('answer', '')}\n\n"
        "一句话总结："
    )
    try:
        resp = await _make_llm(streaming=False).ainvoke([HumanMessage(content=prompt)])
        trajectory = (resp.content or "").strip()
    except Exception:
        trajectory = ""
    return {**state, "trajectory": trajectory}


def build_graph():
    """classify_intent → retrieve_context → coach → record_trajectory graph.
    record_trajectory runs after coach and is non-streaming, so it never
    affects the SSE token stream (only 'coach' node tokens are forwarded)."""
    g = StateGraph(AgentState)
    g.add_node("classify_intent", classify_intent_node)
    g.add_node("retrieve_context", retrieve_context_node)
    g.add_node("coach", coach_node)
    g.add_node("record_trajectory", record_trajectory_node)
    g.add_edge(START, "classify_intent")
    g.add_edge("classify_intent", "retrieve_context")
    g.add_edge("retrieve_context", "coach")
    g.add_edge("coach", "record_trajectory")
    g.add_edge("record_trajectory", END)
    return g.compile()
