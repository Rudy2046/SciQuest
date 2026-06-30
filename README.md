# SciQuest UI

> 青少年科创项目指导平台的前端设计系统与组件库

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## 这是什么

SciQuest 是面向中学生的科创项目指导平台，用七步研究流程（发现问题 → 文献调研 → 提出假设 → 实验设计 → 数据收集 → 分析结论 → 展示汇报）引导学生完成科学探究，并配备 AI 教练式追问、思考轨迹记录、版本快照等功能。

**本仓库是 SciQuest 的前端 UI 设计系统**，包含面向教育场景设计的组件库、页面原型与设计规范。完整产品（AI Agent 逻辑、数据库架构、后端服务）不在本仓库中。

---

## 为什么开源这部分

国内外都没有找到与 SciQuest 高度对标的产品。在调研 Science Buddies、Linear、Notion、Loom、Portfoliobox 等产品的 UI 设计后，我们沉淀出一套**适合教育场景的设计语言**——面向学生的低焦虑引导式交互、面向教师的高密度监控看板、面向公开展示的作品集风格页面。

这套设计系统本身具备通用性，希望能帮助其他教育科技 / 青少年成长记录类产品的开发者少走弯路，也欢迎同行交流与共建。

---

## 包含内容

```
sciquest-ui/
├── components/          # 可复用 UI 组件
│   ├── StepProgress/     # 七步进度指示器
│   ├── AIChat/            # AI 追问对话框
│   ├── StudentCard/       # 教师看板学生卡片
│   ├── TimelineTrace/     # 思考轨迹时间线
│   └── ProjectGallery/    # 项目作品集画廊
├── pages/                # 完整页面原型（HTML 示例）
│   ├── student-project.html      # 学生端项目主页
│   └── teacher-dashboard.html    # 教师端监控看板
├── design-tokens/        # 设计规范
│   ├── colors.md
│   ├── typography.md
│   └── spacing.md
└── docs/
    └── DESIGN_PRINCIPLES.md  # 设计原则详解
```

---

## 设计原则速览

- **学生端**：渐进式披露，每次只突出当前步骤，降低认知负担
- **教师端**：信息密度优先，参考 Linear 的极简看板风格，快速扫描班级状态
- **公开展示页**：作品优先，大量留白，参考 Portfoliobox 的作品集设计
- **组织模型**：支持「全员科普 → 申请入院 → 院内系统」三层漏斗，学生档案同时保留原始班级与科创院学员双重身份

详见 [`docs/DESIGN_PRINCIPLES.md`](./docs/DESIGN_PRINCIPLES.md)。

---

## 快速开始

### 直接查看原型

```bash
# 克隆仓库
git clone https://github.com/your-username/sciquest-ui.git
cd sciquest-ui

# 用浏览器直接打开页面原型
open pages/student-project.html
open pages/teacher-dashboard.html
```

### 在自己项目中使用组件

组件基于原生 HTML/CSS 编写，未绑定特定框架，可直接复制改造，也提供 React 版本（见 `components-react/`，开发中）。

```html
<link rel="stylesheet" href="design-tokens/colors.css">
<!-- 复制 components/ 中的对应模块即可使用 -->
```

---

## 设计系统色板

```
主色调：深蓝 #1E40AF   科技感、信任感
辅助色：青绿 #0D9488   创新、生长
警示色：橙   #F59E0B   需要关注
危险色：红   #EF4444   超时、问题
成功色：绿   #10B981   已完成
```

---

## 技术栈

- 原生 HTML / CSS（无依赖，方便迁移到任意框架）
- 图标库：[Tabler Icons](https://tabler.io/icons)
- 设计参考：Linear、Notion、Loom、Science Buddies、Portfoliobox

---

## 关于完整产品

SciQuest 完整产品（AI 教练 Agent、思考轨迹记录、版本快照系统、能力雷达档案）目前面向学校与科创中心提供 SaaS / 私有化部署服务。如果你是学校、科创中心或教育机构，希望了解完整产品，欢迎联系：

- 公众号 / B 站：零一Teacher
- [联系方式占位，请自行替换]

本仓库仅包含可复用的前端设计资源，不代表完整产品功能。

---

## 贡献

欢迎提交 Issue 和 PR，尤其欢迎：
- 适配更多框架（Vue / React / Svelte 版本组件）
- 无障碍访问（a11y）改进
- 移动端适配优化
- 国际化（i18n）支持

提交前请阅读 [`docs/DESIGN_PRINCIPLES.md`](./docs/DESIGN_PRINCIPLES.md)，保持设计语言一致性。

---

## 许可证

MIT License — 可自由用于个人或商业项目，详见 [LICENSE](./LICENSE)。

---

## 致谢

设计灵感来自 Science Buddies（步骤式引导）、Linear（极简看板）、Notion（块级内容与多视图）、Loom（视频记录交互）、Portfoliobox（作品集展示）。感谢这些产品在各自领域树立的设计标杆。
