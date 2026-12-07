# SciQuest · AI 科创导师平台

面向中学生的科技创新项目全过程培育与可信留痕平台——践行 **“学生做（研究主体）· AI 问（启发引导不代劳）· 教师导（节点审批与能力评价）”** 人机协同教育模式。

- **在线运行实例**：https://sciquest.cn
- **数字证书公开验真**：`https://sciquest.cn/verify/<证书哈希>`

---

## 核心特性

1. **七步科研螺旋与五条技术路线**
   - 围绕 **问题发现 → 深入理解 → 探索方案 → 方案设计 → 动手实践 → 测试评估 → 展示交流** 组织全过程探究，支持跨步回溯与逐版快照对比；
   - 第 4–6 步支持多选组合 **实物发明、AI 图像识别、数据分析、软件 / App、科学实验** 五条技术路线并分栏留存实践记录；
   - 内置 **5 个前置学习中心微课模块**（科学方法论、根因分析、原型思维、数据收集与分析、科创展示技巧）与 **12 个跨学科项目脚手架模板**。
2. **七人设苏格拉底式 AI 教练（LangGraph 多节点编排）**
   - 七个步骤分别匹配专属教练人设（好奇的科学记者、耐心的科学分析师、方案催化师、挑剔的工程师导师、鼓励失败的实践伙伴、严谨的数据分析师、温和的演讲教练）；
   - 基于 **LangGraph** 编排 **意图识别 → 上下文组装 → 流式追问引导 → 自动提炼 ≤30 字思考轨迹** 四个环节：启发优先、每次只追问一个聚焦问题，绝不替学生代填答案或代写方案代码；
   - 支持 **`⚠ 记一次失败`**：将未跑通的真实尝试关联至具体对话轮次并计入迭代报告，把挫折转化为成长实证。
3. **人机分层指导与“审批即评价”**
   - 支持按班级动态切换 **自由模式 / 引导模式 / 严格模式**；
   - 教师端班级看板自动监测项目活跃度（停滞 ≥3 天标黄、≥7 天标红预警），实时预览 AI 最近一次追问；
   - 教师在每步提交节点审阅内容与完整思考轨迹，一键 **通过并为对应能力维度打 1–5 星**（或写明理由驳回），自动渲染学生 **六维能力雷达图**（动手实践、逻辑思维、研究能力、协作能力、抗挫力、表达能力）与 **6 枚成就徽章**。
4. **全过程可追溯与成果公开验真**
   - 学生端支持一键导出 **《项目迭代成长报告》**（含总迭代次数、跨步回溯次数、失败修复摘要与版本逐版对比，可直接打印另存为 PDF）；
   - 七步全部审批通过后，教师可签发带签名哈希的 **防篡改数字证书**，任何人均可通过公开链接免登录核验真伪；
   - 遵循未成年人最少信息原则：不开放公开注册，由教师统一导入管理本班学生账号（仅需姓名与行政班），发往大模型接口的内容不含学生个人信息。

---

## 技术架构

| 层级 | 技术选型 |
|------|----------|
| **前端** | Next.js 16 (App Router) · TypeScript · Tailwind CSS |
| **后端** | FastAPI · Python 3.11 · SQLAlchemy 2.0 (async) · Alembic |
| **AI 编排** | LangGraph · LangChain OpenAI 兼容层（默认适配 DeepSeek，零代码切换任意国产/主流模型） |
| **数据与缓存** | PostgreSQL 16 · Redis 7 |
| **网关与部署** | Caddy 2（自动 HTTPS 与 SSE 流式反代）· Docker Compose 一键编排 5 个容器服务 |
| **质量保障** | 后端 `pytest` 自动化测试套件（49 项测试覆盖核心业务与权限边界） |

---

## 快速部署（3 分钟一键启动）

### 1. 环境要求
- Docker 24+ 与 Docker Compose V2（一台 2 核 2G/4G 云服务器或本地电脑即可运行）

### 2. 配置环境变量并启动

```bash
git clone https://github.com/Rudy2046/SciQuest.git
cd SciQuest

cp .env.example .env
```

编辑 `.env` 文件，填写以下关键配置（其余保持默认即可）：

```env
# 生产环境如绑定域名自动开启 HTTPS，可取消以下两行注释：
# COMPOSE_FILE=docker-compose.yml
# DOMAIN=your-domain.example.com

JWT_SECRET=请替换为随机高强度密钥字符串
POSTGRES_PASSWORD=请替换为安全的数据库密码

# 首次启动自动创建的初始教师账号
INIT_TEACHER_USERNAME=teacher
INIT_TEACHER_PASSWORD=请设置初始教师密码
INIT_TEACHER_NAME=指导老师

# OpenAI 兼容大模型接口（默认 DeepSeek，详见 docs/AI模型配置指南.md）
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat
LLM_API_KEY=sk-你的大模型密钥
```

一键构建并启动全部 5 个服务（`postgres`、`redis`、`backend`、`frontend`、`caddy`）：

```bash
docker compose up -d --build
```

启动完成后浏览器访问 `http://localhost`（或配置的 `https://你的域名`），使用上方设置的初始教师账号登录即可创建班级并批量导入学生账号。

> 更多国产及主流大模型（DeepSeek、通义千问、智谱 GLM、Gemini 等）无缝切换方法详见 [`docs/AI模型配置指南.md`](docs/AI模型配置指南.md)。

---

## 目录结构

```text
SciQuest/
├── backend/                  # FastAPI 后端服务
│   ├── alembic/              # 数据库迁移脚本
│   ├── app/
│   │   ├── agents/           # LangGraph 状态图编排与七步 AI 教练提示词
│   │   ├── api/              # 认证、项目、七步版本、流式对话、教师审批、证书验真路由
│   │   ├── models/           # SQLAlchemy 异步数据模型
│   │   └── services/         # 版本快照、能力折算与徽章服务
│   └── tests/                # 自动化测试套件
├── frontend/                 # Next.js 16 前端应用（学生端 / 教师端 / 证书公开验真页）
├── deploy/
│   └── Caddyfile             # Caddy 自动 HTTPS 与 SSE 流式反向代理配置
├── docs/
│   └── AI模型配置指南.md       # OpenAI 兼容模型零代码切换说明
├── .env.example              # 环境变量模板
└── docker-compose.yml        # 五服务容器编排配置
```

---

## 运行自动化测试

```bash
docker compose run --rm backend pytest tests/ -v
```
