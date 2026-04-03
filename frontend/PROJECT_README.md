# PanCodeUI Frontend

> Next.js 14 + React 18 + TypeScript + Radix UI + Tailwind CSS

## 📦 项目结构

```
frontend/
├── public/                 # 静态资源
├── src/
│   ├── app/              # Next.js App Router
│   │   ├── (auth)/      # 登录模块（保留）
│   │   ├── agents/       # Agent 管理
│   │   ├── workflows/    # 工作流（核心）
│   │   ├── skills/       # Skills 市场
│   │   ├── knowledge/     # 知识库
│   │   └── settings/     # 设置
│   ├── components/        # 共享组件
│   │   ├── agents/        # Agent 相关组件
│   │   ├── workflows/     # 工作流组件
│   │   ├── ui/            # UI 组件
│   │   └── forms/         # 表单组件
│   ├── lib/               # 工具库
│   │   ├── agents/        # Agent 相关逻辑
│   │   ├── workflows/     # 工作流引擎
│   │   ├── vector-store/  # 向量存储
│   │   └── llm/           # LLM 适配器
│   └── styles/           # 全局样式
├── package.json
├── tsconfig.json
├── next.config.js
└── tailwind.config.ts
```

## 🎯 开发优先级

### Phase 1: MVP (Week 1-2)
1. ✅ 项目初始化
2. ⏸️ 基础布局（导航、侧边栏）
3. ⏸️ Agent CRUD 页面
4. ⏸️ Agent 对话界面
5. ⏸️ Skills 基础 CRUD

### Phase 2: Workflow (Week 3-4)
1. ⏸️ 工作区聊天界面（虚拟群聊）
2. ⏸️ 指挥官 Agent 基础逻辑
3. ⏸️ 任务树可视化
4. ⏸️ Agent 分配界面

### Phase 3: 增强 (Week 5-6)
1. ⏸️ 知识库 CRUD
2. ⏸️ 记忆搜索界面
3. ⏸️ 模型配置页面
4. ⏸️ Skills 编辑器

## 🚀 启动开发

```bash
cd /Users/panan/Desktop/PanCodeUI/frontend
npm install
npm run dev
```

---

*初始化时间: 2026-04-02 20:36*
*下一步: 创建基础页面和组件*
