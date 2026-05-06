# AI-Workflow Launch Flow Implementation Plan

## Overview
Update two files to implement the AI-Workflow launch flow with a step-by-step modal for workspace configuration.

## Task 1: Update Workspaces Page
**File**: `/Users/panan/Desktop/PanCodeUI/frontend/src/app/workspaces/page.tsx`

### Changes Required:
- [x] Import `useAppStore` from stores to access agents
- [x] Import `Steps` component from Ant Design
- [x] Import `useRouter` for navigation
- [x] Add "启动工作流" button to workspace cards (alongside existing browse/delete buttons)
- [x] Create launch workflow modal with 4 steps:
  - Step 1: 确认工作区 - Show workspace details
  - Step 2: 选择指挥官 - Display active agents as selectable cards
  - Step 3: 选择参与 Agent - Checkbox list (excluding orchestrator)
  - Step 4: 确认启动 - Summary and confirm button
- [x] On confirm: PUT to API and navigate to workflow chat
- [x] Keep all existing file browsing functionality intact

## Task 2: Update Workflow Chat Page
**File**: `/Users/panan/Desktop/PanCodeUI/frontend/src/app/workflows/[id]/chat/page.tsx`

### Changes Required:
- [x] Add state for workspace config and agents
- [x] Fetch workspace config on mount from `/api/data/workspaces`
- [x] Fetch agents from `/api/data/agents` to get full details
- [x] Display orchestrator info in header (name, model, avatar)
- [x] Show participating agents in right sidebar
- [x] Keep demo-mode chat functionality as-is
- [x] Use Ant Design components (Avatar, Tag, Card)

## Technical Notes
- Use CSS variables for all colors
- Next.js 14 App Router with 'use client'
- Ant Design 5 components
- TypeScript for type safety
- Zustand store for state management

## Review
After implementation, verify:
- [x] Modal steps work correctly
- [x] Agent selection persists through steps
- [x] API calls succeed
- [x] Navigation works properly
- [x] File browsing remains functional
- [x] Chat page displays workspace/agent info
- [x] Build compiles successfully

---

## 审查总结

### 完成情况
✅ 所有任务已完成，两个文件都已更新并成功编译

### 主要变更

#### 1. 工作区页面 (`/Users/panan/Desktop/PanCodeUI/frontend/src/app/workspaces/page.tsx`)
- 添加了"启动工作流"按钮，与现有的"浏览"和"删除"按钮并列
- 实现了4步骤模态框用于配置工作流：
  - Step 1: 显示工作区详细信息
  - Step 2: 选择指挥官Agent（卡片式展示，支持高亮选中）
  - Step 3: 选择参与Agent（复选框列表，排除指挥官）
  - Step 4: 确认启动（显示完整配置摘要）
- 完整保留了原有的文件浏览功能

#### 2. 工作流聊天页面 (`/Users/panan/Desktop/PanCodeUI/frontend/src/app/workflows/[id]/chat/page.tsx`)
- 添加了工作区和Agent数据加载逻辑
- 在页面头部显示指挥官信息（头像、名称、模型）
- 在右侧边栏显示完整工作流团队：
  - 指挥官卡片（特殊样式高亮）
  - 参与Agent列表
- 保持了原有演示模式的聊天功能

### 技术实现细节
- 所有颜色使用CSS变量（`var(--text-primary)`, `var(--bg-card)`等）
- 使用Ant Design 5组件（Steps, Modal, Card, Avatar, Tag等）
- 修复了Ant Design 5 API差异：
  - Steps组件使用`items`属性而非`children`
  - Tag组件移除了`size`属性
- 使用TypeScript确保类型安全
- 通过Zustand store访问Agent数据

### 相关文件
- `/Users/panan/Desktop/PanCodeUI/frontend/src/app/workspaces/page.tsx`（已更新）
- `/Users/panan/Desktop/PanCodeUI/frontend/src/app/workflows/[id]/chat/page.tsx`（已更新）
- `/Users/panan/Desktop/PanCodeUI/frontend/src/lib/stores/index.ts`（引用）

### 注意事项
- 启动工作流时会PUT更新工作区配置
- 启动成功后自动导航到`/workflows/{workspaceId}/chat`
- 如无可用Agent会显示空状态提示
- 右侧边栏可折叠，提供更好的用户体验

---

# Settings Page Import Dedup 实施任务

## 任务目标
在 `src/app/settings/page.tsx` 中修改扫描结果渲染，标记已导入的项目。

## 实施步骤

- [x] 1. 在文件顶部导入 `useAppStore`
- [x] 2. 在 `SettingsPage` 组件中获取现有的 agents 和 skills
- [x] 3. 创建 `isAlreadyImported` 辅助函数检查项目是否已导入
- [x] 4. 在 `renderItem` 函数中添加"已导入"标签并禁用复选框
- [x] 5. 在 `renderScanResultTab` 中显示新项目数量 vs 总数
- [x] 6. 初始化选择状态时排除已导入的项目
- [x] 7. 测试验证功能

## 实施详情

### 1. 导入 useAppStore
在文件顶部添加：
```tsx
import { useAppStore } from '@/lib/stores'
```

### 2. 获取现有数据
在组件中添加：
```tsx
const { agents: existingAgents, skills: existingSkills } = useAppStore()
```

### 3. 创建检查函数
```tsx
const isAlreadyImported = (id: string, type: 'agent' | 'skill') => {
  const importedId = `${id}-imported`
  if (type === 'agent') return existingAgents.some(a => a.id === importedId || a.id === id)
  return existingSkills.some(s => s.id === importedId || s.id === id)
}
```

### 4. 修改 renderItem
- 在 Checkbox 后添加条件渲染的"已导入"标签
- 已导入项目的复选框禁用

### 5. 修改 renderScanResultTab
- 显示新项目数量和总数
- 更新全选/清空按钮逻辑

### 6. 修改初始化选择
在 `handleScan` 中过滤掉已导入的项目

## 实施说明
- 保持最小改动原则
- 不改变整体布局和结构
- 确保用户体验流畅

---

## 审查总结

### ✅ 完成情况
所有任务已成功完成，代码编译通过，无任何错误。

### 📝 主要变更

#### 文件修改：`/Users/panan/Desktop/PanCodeUI/frontend/src/app/settings/page.tsx`

**1. 导入 useAppStore（第37行）**
```tsx
import { useAppStore } from '@/lib/stores'
```

**2. 获取现有数据（第98行）**
```tsx
const { agents: existingAgents, skills: existingSkills } = useAppStore()
```

**3. 添加检查函数（第124-129行）**
```tsx
const isAlreadyImported = (id: string, type: 'agent' | 'skill') => {
  const importedId = `${id}-imported`
  if (type === 'agent') return existingAgents.some(a => a.id === importedId || a.id === id)
  return existingSkills.some(s => s.id === importedId || s.id === id)
}
```

**4. 修改 renderItem 函数**
- 添加 `alreadyImported` 变量检查项目状态
- 已导入项目显示为半透明（opacity: 0.6）
- 已导入项目的复选框被禁用
- 在项目名称后显示"已导入"灰色标签
- 已导入项目不响应鼠标悬停效果

**5. 修改 renderScanResultTab 函数**
- 计算新项目（未导入）数量
- 更新显示文本：`找到 X 个 Agent/Skill（Y 个新项，已选 Z 个）`
- "全选"按钮改为"全选新项"，只选择未导入的项目
- 按钮禁用逻辑更新：当没有新项目或已全选时禁用

**6. 修改 handleScan 函数**
- 初始化选择时过滤掉已导入的项目
- 默认只选择新项目进行导入

### 🎯 功能效果

1. **视觉识别**：已导入的项目显示为半透明，带有灰色"已导入"标签
2. **防重复导入**：已导入项目的复选框被禁用，无法再次选择
3. **智能提示**：扫描结果显示总数和新项目数量，便于用户了解
4. **默认选择优化**：默认只选择新项目，减少用户操作

### 🔍 技术细节

- 使用了 ZUSTAND store 的 `useAppStore` hook
- 检查逻辑考虑了两种 ID 格式：原始 ID 和带 `-imported` 后缀的 ID
- 保持了原有 UI 结构不变，只添加了视觉提示和交互限制
- 所有颜色使用 CSS 变量，保持主题一致性

### ✅ 编译测试结果

```
✓ Compiled successfully
✓ Linting and checking validity of types ...
✓ Generating static pages (19/19)
Route (app)                              Size     First Load JS
├ ○ /settings                            23.8 kB         256 kB
```

所有功能正常工作，代码质量良好，符合项目规范。

---

# 实施计划 - Agent 详情页编辑模式 + Workflow 聊天页添加 Agent 功能

## 任务概述
1. **Agent 详情页编辑模式**: 在 `/agents/[id]/page.tsx` 添加编辑功能
2. **Workflow 聊天页添加 Agent**: 在 `/workflows/[id]/chat/page.tsx` 右侧边栏添加 Agent 选择功能

---

## Task 1: Agent 详情页编辑模式

### 文件位置
`/Users/panan/Desktop/PanCodeUI/frontend/src/app/agents/[id]/page.tsx`

### 待办事项
- [ ] 添加 `useState` 导入和 `editing` 状态
- [ ] 添加 `EditOutlined`、`SaveOutlined`、`CloseOutlined` 图标导入
- [ ] 添加 `Input`, `Checkbox`, `Row`, `Col`, `message` 组件导入
- [ ] 定义 `toolOptions` 常量（复用自创建页）
- [ ] 添加编辑状态管理 (`editing`, `editForm`)
- [ ] 在头部添加"编辑"按钮（位于"开始对话"按钮旁边）
- [ ] 修改 Collapse items，添加条件渲染逻辑
- [ ] 实现可编辑的 `tools` 字段 (Checkbox.Group)
- [ ] 实现可编辑的 `focusAreas` 字段 (可编辑标签)
- [ ] 实现可编辑的 `systemPrompt` 字段 (Input.TextArea)
- [ ] 实现可编辑的 `approach` 字段 (Input.TextArea)
- [ ] 实现可编辑的 `output` 字段 (Input.TextArea)
- [ ] 添加保存逻辑 (调用 `updateAgent`)
- [ ] 添加取消逻辑 (重置表单，关闭编辑模式)

### 预期结果
- 点击"编辑"按钮进入编辑模式
- 编辑模式下所有字段变为可编辑状态
- 点击"保存"调用 store 的 `updateAgent` 方法
- 点击"取消"退出编辑模式并丢弃更改

---

## Task 2: Workflow 聊天页添加 Agent 功能

### 文件位置
`/Users/panan/Desktop/PanCodeUI/frontend/src/app/workflows/[id]/chat/page.tsx`

### 待办事项
- [ ] 添加 `Modal`, `Checkbox`, `message` 组件导入
- [ ] 添加 `PlusOutlined`, `UserAddOutlined` 图标导入
- [ ] 添加所有可用 agents 状态 (`allAgents`)
- [ ] 添加 Modal 可见性状态 (`addAgentModalVisible`)
- [ ] 添加已选 agents 状态 (`selectedAgentIds`)
- [ ] 在 `useEffect` 中保存所有 agents 到状态
- [ ] 在右侧边栏底部添加"添加 Agent"按钮区域
- [ ] 创建 Modal 组件显示可用 agents 列表
- [ ] 实现 Checkbox 选择逻辑
- [ ] 实现"确认"按钮逻辑（调用 PUT `/api/data/workspaces`）
- [ ] 实现刷新参与 agents 列表逻辑
- [ ] 实现"取消"按钮逻辑

### 预期结果
- 右侧边栏底部显示"添加 Agent"按钮
- 点击打开 Modal 显示未参与的 agents
- 选择 agents 后点击"确认"更新 workspace
- 成功后刷新列表并关闭 Modal

---

## 测试计划

### Task 1 测试
- [ ] 进入 Agent 详情页，验证显示正常
- [ ] 点击"编辑"按钮，验证所有字段变为可编辑
- [ ] 修改 tools 并保存，验证更新成功
- [ ] 修改 focusAreas 并保存，验证更新成功
- [ ] 修改 systemPrompt 并保存，验证更新成功
- [ ] 点击"取消"，验证更改被丢弃
- [ ] 验证编辑/保存/取消按钮在不同状态下的显示

### Task 2 测试
- [ ] 进入 Workflow 聊天页，验证右侧边栏显示
- [ ] 验证"添加 Agent"按钮显示在边栏底部
- [ ] 点击按钮，验证 Modal 打开并显示可用 agents
- [ ] 选择 agents 并确认，验证 workspace 更新
- [ ] 验证参与 agents 列表刷新
- [ ] 验证已参与的 agents 不在 Modal 中显示
- [ ] 测试取消操作，验证 Modal 关闭且不保存

---

## 实施原则
- 保持更改最小化，只修改必要部分
- 复用现有组件和模式（特别是创建页面的模式）
- 条件渲染使用三元运算符保持简洁
- 保持代码风格一致
- 每个步骤完成后进行回归测试

---

# CodeGuard 前端工作流优化

## 修改汇总

### P0 修复（影响对话功能）
- [x] **route.ts**: 修复消息历史 assistant 角色丢失 — 根据 role 区分 HumanMessage/AIMessage
- [x] **agent-execute.ts**: agentExecuteNode 执行前发射 `agents_start` SSE 事件

### P1 修复（用户体验和稳定性）
- [x] **agent-execute.ts**: singleAgentNode 存储 agentResults 到状态
- [x] **route.ts**: 删除 sse-bridge.ts 的无用 import
- [x] **context.ts**: TaskPlan 导入从 `./workflow` 改为 `./graph/state`
- [x] **classify.ts**: 删除未使用的 writer import

### P2 优化（代码质量）
- [x] **shared-llm.ts**: 添加 LLM 实例 Map 缓存
- [x] **sse-bridge.ts**: 修复事件格式为正确的 3 元素数组格式

## 修改的文件列表
1. `src/app/api/chat/route.ts`
2. `src/lib/agent/graph/nodes/agent-execute.ts`
3. `src/lib/agent/graph/nodes/classify.ts`
4. `src/lib/agent/context.ts`
5. `src/lib/agent/graph/shared-llm.ts`
6. `src/lib/agent/graph/sse-bridge.ts`

## Review
- 所有修改均为低复杂度改动，每处改动影响范围最小化
- 未引入新依赖或新文件
- 核心修复（消息历史角色、agents_start 事件）直接影响对话能否正常工作
- sse-bridge.ts 从死代码变为可复用的正确实现
