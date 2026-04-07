# PanCodeUI 前端开发计划

## 核心约束
- Next.js 14 + Next.js API Routes（文件系统访问）
- UI 风格：暗色科技风（深色背景 + 霓虹高亮 + 玻璃拟态）
- 支持一键换肤（亮色/暗色切换）
- **优先使用 Ant Design 组件库**
- **数据存储：项目目录文件（Markdown + YAML frontmatter）**

---

## Phase 1-6 ✅ (已完成)

---

## Phase 7: 真实数据接入 ✅

- [x] 文件系统存储架构（data/agents/ + data/skills/ + workspaces.json）
- [x] API Routes（CRUD + 扫描 + 文件浏览）
- [x] 一键导入（扫描本地 Claude/OpenClaw 配置）
- [x] 去除 Mock 数据，Store 异步化

---

## Phase 8: 创建规范化 + AI-Workflow 流程 ✅

### A. Agent/Skill 创建规范化 ✅

- [x] **A1: 类型扩展** — Agent 新增 tools/version/focusAreas/approach/output/systemPrompt；Skill 新增 tools/version/triggerKeywords
- [x] **A2: Agent 创建页** — 5步表单（基本信息→能力配置→绑定Skills→System Prompt→预览确认）
- [x] **A3: Skill 创建页** — 4步表单（基本信息→触发与工具→Prompt模板→预览确认）
- [x] **A4: Agent 详情页** — 折叠面板展示全部字段
- [x] **导入增强** — Agent/Skill 分开展示，点击查看详情抽屉（Drawer）
- [x] **市场暂停** — 标记"暂停开发"

### B. AI-Workflow 启动流程 ✅

- [x] **B1: 工作区页面** — 新增"启动工作流"按钮 + 4步骤 Modal（确认工作区→选择指挥官→选择Agent→确认启动）
- [x] **B2: 工作流聊天页** — 加载工作区配置，显示指挥官和参与 Agent，右侧面板展示团队

---

## Review: Phase 8 变更总结

### 变更文件
1. `src/lib/stores/index.ts` — Agent/Skill/Workspace 类型扩展
2. `src/lib/data-path.ts` — 读写方法适配新字段
3. `src/app/api/data/agents/route.ts` — POST 适配新字段
4. `src/app/api/data/skills/route.ts` — POST 适配新字段
5. `src/app/api/data/workspaces/route.ts` — 新增 orchestratorId/status
6. `src/app/api/scan/route.ts` — 扫描返回完整内容（tools/focusAreas/approach/output/content）
7. `src/app/agents/create/page.tsx` — 重写为 5 步分步表单
8. `src/app/skills/create/page.tsx` — 重写为 4 步分步表单
9. `src/app/agents/[id]/page.tsx` — 折叠面板展示新字段
10. `src/app/settings/page.tsx` — 导入增强（Agent/Skill 分开、详情抽屉）
11. `src/app/market/page.tsx` — 暂停开发
12. `src/app/workspaces/page.tsx` — 新增工作流启动 Modal
13. `src/app/workflows/[id]/chat/page.tsx` — 显示指挥官和参与 Agent

### 核心特性
- **创建规范化**：参考 Claude Code 原生格式，生成的 .md 文件包含完整 YAML frontmatter
- **导入增强**：120+ Agent / 156+ Skill 可扫描，每个可点击查看完整配置详情
- **AI-Workflow**：4步骤启动流程（选指挥官→选 Agent→确认→进入工作流）
- **全部编译通过**

---

## Phase 9: 供应商显示修复 + 多供应商配置

### A. 亮色主题供应商显示修复 ✅

- [x] 移除 ghost 按钮属性，改为显式颜色控制

### B. 多供应商 API 配置管理 ✅

- [x] data-path.ts 新增 ProviderConfig 类型和读写方法
- [x] api/providers/route.ts — CRUD（GET 脱敏、POST 新增、PUT 更新、DELETE 删除）
- [x] settings 页面重写模型配置区域为多供应商管理卡片
- [x] 添加供应商弹窗（预设模板 + 自定义）
- [x] 编辑供应商弹窗（API Key 留空不修改）
- [x] 设为默认 / 删除 / 切换功能
- [x] 安全存储：data/.providers.json（不以 .md 结尾，不被 scan API 扫描）
- [x] 编译通过

### Review

#### 变更文件
1. `src/app/settings/page.tsx` — 移除 ghost 按钮，重写模型配置为多供应商管理
2. `src/lib/data-path.ts` — 新增 PROVIDERS_FILE 路径、ProviderConfig 接口、listProviders/writeProviders
3. `src/app/api/providers/route.ts` — 新增安全 CRUD API

#### 核心设计
- **安全隔离**：providers 存储在 `.providers.json`（隐藏文件），API 返回脱敏 key
- **多配置支持**：可添加多个供应商，每个独立 name/baseUrl/apiKey
- **默认切换**：星标设置默认供应商，删除时自动转移默认
- **预设模板**：内置 Claude/GLM/OpenAI/DeepSeek/自定义 5 种预设

---

## Phase 10: 导入去重 + 编辑保存 + Skills 改造 + Workflow 增强 + MCP 工具库

### A. 导入去重 ✅
- [x] Settings 扫描结果与 store 对比标记已导入

### B. 编辑保存 Agent/Skill ✅
- [x] API PUT 端点 — agents/skills route.ts
- [x] Store updateAgent/updateSkill 方法
- [x] Agent 详情页增加编辑模式
- [x] 新建 Skill 详情/编辑页

### C. Skills 页面改造 ✅
- [x] 改名 "Skills 广场" → "Skills"
- [x] 删除一键导入按钮
- [x] 卡片链接详情页

### D. Workflow 增强 ✅
- [x] 文件浏览器面包屑导航 + 多层下钻
- [x] 聊天页支持新增 Agent

### E. MCP 工具库 ✅
- [x] API: `/api/mcp-tools` — 扫描(Claude/Gemini/Codex) + 导入 + 去重 + 删除
- [x] 页面: `/mcp-tools` — 统计卡片 + 工具列表 + 扫描导入弹窗 + 详情弹窗
- [x] 侧边栏导航新增 "MCP 工具库"

### F. Bug 修复
- [x] OpenClaw scan: YAML 字段 {primary,fallbacks} 对象导致 React 渲染崩溃
- [x] parseMarkdown 添加 safeStr/safeStrArr 类型安全转换
- [x] OpenClaw JSON config 同样修复对象类型
