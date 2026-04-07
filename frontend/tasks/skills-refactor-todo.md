# Skills 页面改造任务清单

## 任务概述
改造 Skills 页面并创建新的 Skill 详情/编辑页面

## 任务清单

### Part 1: 修改 Skills 页面
- [ ] 1.1 修改标题：将 "Skills 广场" 改为 "Skills"
- [ ] 1.2 移除 "一键导入" 按钮
- [ ] 1.3 将 Skill 卡片改为可点击链接，跳转到 `/skills/${skill.id}` 详情页
- [ ] 1.4 测试修改后的列表页功能

### Part 2: 创建 Skill 详情/编辑页
- [ ] 2.1 创建目录结构 `/src/app/skills/[id]/`
- [ ] 2.2 创建 `page.tsx` 文件，实现基础布局
- [ ] 2.3 实现详情展示模式（参考 Agent 详情页风格）
  - [ ] 显示所有字段：name, description, category, source, version
  - [ ] 使用 Collapse 面板展示：tools, triggerKeywords, content
  - [ ] 添加 "返回列表" 按钮
- [ ] 2.4 实现编辑模式
  - [ ] 添加 "编辑" 按钮，切换到编辑模式
  - [ ] 将各字段改为 Input/TextArea 输入框
  - [ ] 添加 "保存" 按钮，调用 `updateSkill()` API
- [ ] 2.5 测试详情页的查看和编辑功能

### Part 3: 最终验证
- [ ] 3.1 完整流程测试：列表页 -> 详情页 -> 编辑 -> 保存 -> 返回列表
- [ ] 3.2 样式一致性检查（深色科幻风格）
- [ ] 3.3 响应式布局测试
- [ ] 3.4 边界情况测试（Skill 不存在、保存失败等）

## 技术要点
- 使用 Next.js 13+ App Router 和 `Link` 组件
- 使用 Ant Design 组件：Card, Tag, Button, Space, Input, Collapse, Descriptions, message
- 使用 Zustand store 的 `skills` 和 `updateSkill` 方法
- 遵循现有深色科幻风格设计
- 参考 Agent 详情页的实现模式

## 关键文件
- 修改：`/src/app/skills/page.tsx`
- 新建：`/src/app/skills/[id]/page.tsx`
- Store：`/src/lib/stores/index.ts`
- 参考：`/src/app/agents/[id]/page.tsx`
