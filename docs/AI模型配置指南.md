# AI 模型配置与切换指南

SciQuest 的「AI 教练」对话现在走 **OpenAI 兼容层**,意味着你可以接入任何提供 OpenAI 兼容接口的模型商(Gemini、DeepSeek、OpenRouter、Groq、智谱、通义……),**切换模型只改 3 个环境变量,不动代码**。

---

## 一、快速开始(配 Gemini)

### 1. 拿一个 Gemini API Key
- 打开 https://aistudio.google.com/apikey
- 创建一个 API key(Gemini Flash 有免费额度,开发够用)

### 2. 填进 `.env`
编辑项目根目录的 `.env`,找到这三行,把 key 填上:

```env
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
LLM_MODEL=gemini-2.0-flash
LLM_API_KEY=<把你的 Gemini key 粘在这里>
```

### 3. 重启后端读取新 key
```bash
docker compose up -d backend
```
> ⚠️ 用 `up -d`,**不要用 `restart`** —— `restart` 不会重新读取 `.env`,`up -d` 才会用新环境变量重建容器。

配置好了。进项目页跟 AI 教练对话,就会用 Gemini 回复。

---

## 二、怎么测试

### 方法 A:在浏览器里测(推荐)
1. 打开 http://localhost
2. 登录学生账号:`student@test.com` / `test123`
3. 进任意一个项目 → 右侧「AI 教练」对话框
4. 输入一句话(比如「我想研究校园噪音的问题」)→ 回车
5. 正常的话:AI 会**流式**逐字回复,并用提问引导你思考(不会直接给答案)

### 方法 B:命令行测(不开浏览器)
```bash
# 1. 登录拿 cookie
curl -s -X POST http://localhost/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@test.com","password":"test123"}' \
  -c /tmp/ck.txt

# 2. 取一个项目 id
PID=$(curl -s http://localhost/api/projects -b /tmp/ck.txt \
  | python3 -c "import json,sys;print(json.load(sys.stdin)['projects'][0]['id'])")

# 3. 发一条对话(流式返回)
curl -N -X POST "http://localhost/api/projects/$PID/chat" \
  -b /tmp/ck.txt -H "Content-Type: application/json" \
  -d '{"stage":1,"message":"我想研究校园噪音的问题"}'
```

**成功长这样**(逐帧返回,最后 `[DONE]`):
```
data: {"token":"你"}
data: {"token":"观察"}
data: {"token":"到"}
...
data: [DONE]
```

**失败长这样**(会告诉你原因):
```
data: {"error": "..."}
data: [DONE]
```
常见错误看第四节。

---

## 三、切换到其他模型

改 `.env` 这 3 行,再 `docker compose up -d backend`,**代码一行不用动**:

| 服务商 | `LLM_BASE_URL` | `LLM_MODEL`(示例) | 拿 key 的地方 | 备注 |
|--------|----------------|---------------------|----------------|------|
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai/` | `gemini-2.0-flash` | aistudio.google.com/apikey | 有免费额度 |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-chat` | platform.deepseek.com | 便宜,中文好 |
| **智谱 GLM** | `https://open.bigmodel.cn/api/paas/v4/` | `glm-4-flash` | open.bigmodel.cn | flash 免费 |
| **通义千问** | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` | dashscope.aliyun.com | 新用户免费额度 |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `google/gemini-2.0-flash-exp:free` | openrouter.ai | 一个 key 聚合几十个模型,带 `:free` 的免费 |
| **Groq** | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` | console.groq.com | 免费,超快 |
| **Anthropic Claude** | `https://api.anthropic.com/v1/` | `claude-sonnet-4-6` | console.anthropic.com | 官方 OpenAI 兼容端点 |

> 只要一个服务商提供「OpenAI 兼容 / OpenAI-compatible」接口,就能这样接。找它文档里的 `base_url` 和模型名填进去即可。

**例:切到 DeepSeek**
```env
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat
LLM_API_KEY=<你的 deepseek key>
```
```bash
docker compose up -d backend
```

---

## 四、排错

| 现象 | 原因 | 解决 |
|------|------|------|
| `data: {"error": "Missing credentials..."}` | `LLM_API_KEY` 没填 | 填 key,`docker compose up -d backend` |
| `error: ... 401 ... invalid api key` | key 错了 / 复制多了空格 | 检查 key |
| `error: ... 404 ... model not found` | `LLM_MODEL` 写错 | 对照上表模型名 |
| 改了 `.env` 没生效 | 用了 `restart` 没重读环境变量 | 改用 `docker compose up -d backend` |
| 对话框一直转圈没反应 | 后端没起来 / 网络到不了模型商 | `docker compose logs backend` 看日志;国内网络建议用 DeepSeek/智谱/通义 |

**看后端日志:**
```bash
docker compose logs backend --tail 50
```

**确认容器里读到的配置:**
```bash
docker compose exec backend python3 -c \
  "from app.config import settings; print(settings.llm_base_url, settings.llm_model, 'key_set=', bool(settings.llm_api_key))"
```

---

## 五、技术说明(改了哪些)

对话的模型调用统一收敛到一个 provider-agnostic 的函数,涉及文件:

| 文件 | 作用 |
|------|------|
| `.env` | 3 个变量 `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY` —— **唯一需要改的地方** |
| `backend/app/config.py` | 声明这 3 个配置项(默认值指向 Gemini) |
| `backend/app/agents/graph.py` | `stream_stage_response()` 用 **LangChain 的 `ChatOpenAI(base_url=...)`** 流式调用(`.astream()`),阶段提示词作为 `SystemMessage` |
| `backend/app/api/chat.py` | SSE 端点,把 `settings` 里的 3 个值传给上面的函数 |
| `backend/pyproject.toml` | 依赖:`langchain-openai`(+ 已有的 `langgraph` / `openai`) |

**为什么这样设计:** 底层用 **LangChain** 的 chat 模型接口,配上 OpenAI 兼容的 `base_url` —— 换模型就是改环境变量的事(和裸 SDK 一样简单),同时保留了 LangChain 的统一 streaming / 消息抽象。将来要做多步 agent(路由判断 → 工具 → RAG → 追问)时,直接把这个节点挂进 **LangGraph** 的 `StateGraph` 即可,不用重写调用层。只有当某个服务商完全没有 OpenAI 兼容接口时(现在很少),才需要额外适配。

> 阶段提示词在 `backend/app/agents/prompts/stage_1.txt … stage_7.txt`,想调 AI 的引导风格改这些文本即可,同样不用动代码。
