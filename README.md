# PanCodeUI

基于 LangGraph 的多 Agent 协作平台。通过可视化界面管理 Agent、编排工作流，实现 AI Agent 团队的协同工作。

## 架构概览

```
┌─────────────────────────────────────────────────┐
│                  Next.js 前端                     │
│  Agent 管理 · 工作流编排 · 技能市场 · 知识库       │
└────────────────────┬────────────────────────────┘
                     │ SSE (Server-Sent Events)
┌────────────────────▼────────────────────────────┐
│              LangGraph StateGraph                │
│                                                  │
│  classify ──→ plan ──→ Send() 并行 ──→ synthesize │
│                                                  │
│  Agent ReAct 循环 (createReactAgent)              │
│  内置工具 + MCP Bridge 外部工具                    │
└────────────────────┬────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────┐
│           数据层 (Markdown + JSON)                │
│  Agent · Skill · Workspace · Provider            │
└──────────────────────────────────────────────────┘
```

### 工作流引擎

采用 **Map-Reduce Supervisor** 模式，指挥官 Agent 负责任务规划和结果汇总：

- **classify** — 根据 @mention 数量决定路由（单 Agent / 三阶段 / 直接并行）
- **plan** — 指挥官 LLM 生成结构化任务计划
- **agent_execute** — 通过 `Send()` 并行执行多个 Agent 的 ReAct 循环
- **synthesize** — 指挥官 LLM 汇总所有 Agent 结果

## 技术栈

| 层 | 技术 |
|----|------|
| 前端框架 | Next.js 14 (App Router) + React 18 + TypeScript |
| UI | Ant Design 6 + Tailwind CSS + Radix UI |
| 状态管理 | Zustand |
| Agent 引擎 | LangGraph StateGraph + LangChain |
| LLM | ChatAnthropic (支持 Sonnet / Opus / Haiku) |
| 工具协议 | MCP (Model Context Protocol) |
| 数据存储 | Markdown (frontmatter) + JSON 文件 |

## 功能模块

- **Agent 管理** — 创建/编辑/删除 Agent，配置模型、工具、技能、系统提示词
- **工作流编排** — 多 Agent 工作区，支持指挥官模式、@mention 路由、并行执行
- **Agent 对话** — 单 Agent 直连对话和多 Agent 协作对话，SSE 流式输出
- **技能市场** — 导入/管理 Agent 技能模板（兼容 Claude Code Skills 格式）
- **MCP 工具** — 配置和管理外部 MCP 工具服务器
- **知识库** — 为 Agent 提供知识参考
- **记忆系统** — Agent 长期记忆存储和检索
- **设置中心** — LLM 供应商配置、Agent/Skill 扫描导入

## 项目结构

```
PanCodeUI/
├── frontend/                    # Next.js 应用
│   ├── src/
│   │   ├── app/                 # 页面路由
│   │   │   ├── agents/          # Agent 管理页
│   │   │   ├── workflows/       # 工作流对话页
│   │   │   ├── skills/          # 技能管理页
│   │   │   ├── knowledge/       # 知识库页
│   │   │   ├── settings/        # 设置页
│   │   │   ├── market/          # 技能市场页
│   │   │   ├── mcp-tools/       # MCP 工具页
│   │   │   ├── memory/          # 记忆管理页
│   │   │   └── api/             # API 路由
│   │   │       ├── chat/        # SSE 流式对话 API
│   │   │       ├── conversations/ # 对话持久化
│   │   │       ├── data/        # Agent/Skill/Workspace CRUD
│   │   │       ├── mcp-tools/   # MCP 工具管理
│   │   │       ├── providers/   # LLM 供应商管理
│   │   │       └── scan/        # 目录扫描
│   │   ├── components/          # UI 组件
│   │   │   ├── chat/            # MentionInput 等
│   │   │   ├── layout/          # Sidebar, TopBar
│   │   │   └── common/          # DirectoryPicker 等
│   │   └── lib/                 # 核心逻辑
│   │       ├── agent/           # Agent 引擎
│   │       │   ├── graph/       # LangGraph 工作流
│   │       │   │   ├── nodes/   # classify, plan, execute, synthesize
│   │       │   │   ├── state.ts # 工作流状态定义
│   │       │   │   └── shared-llm.ts # LLM 工厂
│   │       │   ├── tools/       # 内置工具 + MCP Bridge
│   │       │   ├── context.ts   # Agent 上下文构建器
│   │       │   └── workflow.ts  # 旧版三阶段（已迁移）
│   │       ├── stores/          # Zustand 状态管理
│   │       ├── llm/             # LLM 适配器
│   │       └── data-path.ts     # 数据层 (Agent/Skill/Workspace)
│   └── data/                    # 运行时数据
│       ├── agents/              # Agent 配置 (Markdown)
│       ├── skills/              # Skill 定义 (Markdown)
│       ├── knowledge/           # 知识库 (JSON)
│       ├── memory/              # Agent 记忆
│       └── conversations/       # 对话历史 (JSON)
├── code-guard-project/          # CodeGuard 预提交守门员 (Claude Code Skills)
└── docs/                        # 项目文档
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装和启动

```bash
cd frontend
npm install
npm run dev
```

访问 http://localhost:3000

### 配置 LLM 供应商

1. 启动后进入 **设置** 页面
2. 添加 LLM 供应商（支持 Anthropic API 兼容接口）
3. 设置 API Key 和 Base URL
4. 标记默认供应商

### 创建第一个工作流

1. **创建 Agent** — 在 Agent 管理页创建至少两个 Agent，选择一个作为指挥官
2. **创建工作区** — 在工作区页面添加项目目录
3. **启动工作流** — 点击"启动工作流"，选择指挥官和参与 Agent
4. **开始对话** — 在工作流聊天页面发送消息，使用 @mention 指定 Agent

## 工具系统

### 内置工具

| 工具 | 说明 |
|------|------|
| file_read | 读取文件内容 |
| file_list | 列出目录内容 |
| file_write | 写入文件 |
| memory_save | 保存 Agent 记忆 |
| memory_search | 搜索 Agent 记忆 |
| knowledge_search | 搜索知识库 |

### MCP 工具

通过 MCP 协议桥接外部工具服务器，支持 stdio 和 HTTP 两种连接方式。在设置页配置 MCP 服务器后，Agent 可自动发现和调用外部工具。

## License

MIT
