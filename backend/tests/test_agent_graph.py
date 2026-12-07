import pytest
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from app.agents import graph as graph_mod
from app.agents.graph import (
    build_graph,
    classify_intent_node,
    retrieve_context_node,
    record_trajectory_node,
    AgentState,
)


def make_fake_llm(coach_text="你好世界", classify_label="normal"):
    """Returns a fake _make_llm: streaming=True → coach reply, False → label."""
    def fake(streaming=True):
        content = coach_text if streaming else classify_label
        return GenericFakeChatModel(messages=iter([AIMessage(content=content)]))
    return fake


def base_state(message="测试", intent="") -> AgentState:
    return {
        "stage_number": 1,
        "context": {
            "project_title": "X", "stage_content": "{}",
            "stage_1_summary": "", "revision_count": 0,
        },
        "messages": [{"role": "user", "content": message}],
        "intent": intent,
        "retrieved": "",
        "answer": "",
        "trajectory": "",
    }


@pytest.mark.asyncio
async def test_graph_streams_only_coach_tokens(monkeypatch):
    monkeypatch.setattr(graph_mod, "_make_llm", make_fake_llm(coach_text="你好世界"))
    graph = build_graph()

    tokens = []
    async for ev in graph.astream_events(base_state(), version="v2"):
        if (
            ev["event"] == "on_chat_model_stream"
            and ev.get("metadata", {}).get("langgraph_node") == "coach"
        ):
            tokens.append(ev["data"]["chunk"].content)

    assert "".join(tokens) == "你好世界"


@pytest.mark.asyncio
async def test_classify_intent_reads_label(monkeypatch):
    monkeypatch.setattr(graph_mod, "_make_llm", make_fake_llm(classify_label="stuck"))
    result = await classify_intent_node(base_state("我完全不知道从哪开始"))
    assert result["intent"] == "stuck"


@pytest.mark.asyncio
async def test_classify_intent_falls_back_to_normal(monkeypatch):
    monkeypatch.setattr(
        graph_mod, "_make_llm", make_fake_llm(classify_label="模型胡言乱语没有标签")
    )
    result = await classify_intent_node(base_state("随便说点什么"))
    assert result["intent"] == "normal"


@pytest.mark.asyncio
async def test_retrieve_context_folds_stage_progress_into_retrieved():
    state = base_state()
    state["stage_number"] = 4
    state["context"] = {
        "project_title": "X",
        "stage_content": "{}",
        "stage_1_summary": "已选定方案：研究植物生长速度与光照强度的关系",
        "revision_count": 3,
    }

    result = await retrieve_context_node(state)

    assert "第4步" in result["retrieved"]
    assert "3次" in result["retrieved"]
    assert "已选定方案：研究植物生长速度与光照强度的关系" in result["retrieved"]


@pytest.mark.asyncio
async def test_retrieve_context_is_pure_and_does_not_touch_llm(monkeypatch):
    """retrieve_context_node must not call _make_llm — it's DB/network free."""
    def boom(streaming=True):
        raise AssertionError("retrieve_context_node must not call the LLM")

    monkeypatch.setattr(graph_mod, "_make_llm", boom)
    state = base_state()
    result = await retrieve_context_node(state)
    assert isinstance(result["retrieved"], str)


@pytest.mark.asyncio
async def test_record_trajectory_generates_summary(monkeypatch):
    monkeypatch.setattr(
        graph_mod, "_make_llm",
        make_fake_llm(classify_label="从模糊猜测转向设计对比实验"),
    )
    state = base_state()
    state["answer"] = "你觉得可以怎么验证这个猜测？"
    result = await record_trajectory_node(state)
    assert result["trajectory"] == "从模糊猜测转向设计对比实验"


@pytest.mark.asyncio
async def test_full_graph_produces_trajectory_after_coach(monkeypatch):
    """coach -> record_trajectory -> END: the final graph state must carry a
    non-empty trajectory summary once the coach has answered."""
    monkeypatch.setattr(
        graph_mod, "_make_llm",
        make_fake_llm(coach_text="你先观察一下变量", classify_label="从提问转向设计实验"),
    )
    graph = build_graph()

    final_state = None
    async for ev in graph.astream_events(base_state(), version="v2"):
        if (
            ev["event"] == "on_chain_end"
            and ev.get("metadata", {}).get("langgraph_node") == "record_trajectory"
        ):
            final_state = ev["data"]["output"]

    assert final_state is not None
    assert final_state["trajectory"] == "从提问转向设计实验"


@pytest.mark.asyncio
async def test_record_trajectory_does_not_leak_tokens_into_sse_stream(monkeypatch):
    """The SSE filter in chat.py (on_chat_model_stream + langgraph_node ==
    'coach') must yield exactly the coach's text, with nothing from
    record_trajectory mixed in — regardless of whether record_trajectory's
    own LLM call happens to emit on_chat_model_stream events internally
    (some chat model implementations, including test fakes, emit stream
    events even for .ainvoke() calls). The node tag, not the event type, is
    what keeps record_trajectory's content out of the client-visible stream."""
    monkeypatch.setattr(
        graph_mod, "_make_llm",
        make_fake_llm(coach_text="你好世界", classify_label="normal"),
    )
    graph = build_graph()

    coach_tokens = []
    async for ev in graph.astream_events(base_state(), version="v2"):
        if (
            ev["event"] == "on_chat_model_stream"
            and ev.get("metadata", {}).get("langgraph_node") == "coach"
        ):
            coach_tokens.append(ev["data"]["chunk"].content)

    assert "".join(coach_tokens) == "你好世界"


def make_flaky_llm(coach_text="你好世界"):
    """Streaming call (coach) always succeeds. The first non-streaming call
    (classify_intent) succeeds; the second non-streaming call
    (record_trajectory) raises — simulating a provider hiccup that hits
    record_trajectory specifically, after coach has already run fine."""
    calls = {"non_streaming": 0}

    def fake(streaming=True):
        if streaming:
            return GenericFakeChatModel(messages=iter([AIMessage(content=coach_text)]))
        calls["non_streaming"] += 1
        if calls["non_streaming"] == 1:
            return GenericFakeChatModel(messages=iter([AIMessage(content="normal")]))
        raise RuntimeError("provider hiccup")

    return fake


@pytest.mark.asyncio
async def test_record_trajectory_failure_does_not_break_coach_turn(monkeypatch):
    """If record_trajectory_node's own LLM call fails (timeout, rate limit,
    provider hiccup), that must not raise out of the graph and must not
    turn a successful coach turn into a client-visible error — the node
    catches its own failure and falls back to an empty trajectory."""
    monkeypatch.setattr(graph_mod, "_make_llm", make_flaky_llm(coach_text="你好世界"))
    graph = build_graph()

    coach_tokens = []
    final_state = None
    async for ev in graph.astream_events(base_state(), version="v2"):
        if (
            ev["event"] == "on_chat_model_stream"
            and ev.get("metadata", {}).get("langgraph_node") == "coach"
        ):
            coach_tokens.append(ev["data"]["chunk"].content)
        if ev["event"] == "on_chain_end" and ev.get("name") == "LangGraph":
            final_state = ev["data"]["output"]

    # No exception escaped the astream_events loop (otherwise this test
    # itself would have raised), the coach's answer is unaffected, and
    # trajectory gracefully degrades to "".
    assert "".join(coach_tokens) == "你好世界"
    assert final_state is not None
    assert final_state["trajectory"] == ""
