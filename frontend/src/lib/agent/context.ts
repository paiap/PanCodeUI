/**
 * Agent 上下文构建器
 * 为每个 Agent 构建独立的运行时上下文：
 * - 身份 System Prompt
 * - Skills（技能模板）
 * - 记忆（长期记忆）
 * - 知识库
 * - 项目任务
 * - 团队信息
 */

import { readAgent, readSkill, listWorkspaces } from '@/lib/data-path'
import type { TaskPlan } from './graph/state'
import fs from 'fs'
import path from 'path'

const MEMORY_DIR = path.join(process.cwd(), 'data', 'memory')
const KNOWLEDGE_DIR = path.join(process.cwd(), 'data', 'knowledge')

/**
 * 为 Agent 构建完整的运行时 System Prompt
 */
export function buildAgentContext(
  agentId: string,
  workspaceId: string,
  taskContext?: string,
  taskPlan?: { summary: string; tasks: { agentId: string; agentName: string; task: string }[] },
): string {
  const agent = readAgent(agentId)
  if (!agent) throw new Error(`Agent ${agentId} 不存在`)

  const sections: string[] = []

  // ===== 1. Agent 身份 =====
  sections.push(`# 你是谁
你的名字是「${agent.name}」。
${agent.description}

${agent.systemPrompt || ''}`)

  // ===== 2. 工作方法 =====
  if (agent.approach) {
    const approach = Array.isArray(agent.approach) ? agent.approach.join('\n') : agent.approach
    sections.push(`# 工作方法\n${approach}`)
  }

  // ===== 3. 输出格式 =====
  if (agent.output) {
    const output = Array.isArray(agent.output) ? agent.output.join('\n') : agent.output
    sections.push(`# 输出格式\n${output}`)
  }

  // ===== 4. Skills（技能模板） =====
  const skillSections: string[] = []
  for (const skillId of agent.skills || []) {
    try {
      const skill = readSkill(skillId)
      if (skill?.content) {
        skillSections.push(`## ${skill.name}\n${skill.content}`)
      }
    } catch { /* skill 可能不存在 */ }
  }
  if (skillSections.length > 0) {
    sections.push(`# 你的技能（Skills）
技能是预定义的任务模板，包含特定场景的工作流程、规范和最佳实践。以下是你掌握的技能：

${skillSections.join('\n\n')}`)
  } else {
    sections.push(`# 你的技能（Skills）
技能（Skills）是预定义的任务模板，包含特定场景的工作流程、规范和最佳实践。
你当前未配置特定技能，但可以依靠通用能力和 MCP 工具完成各类任务。`)
  }

  // ===== 5. 长期记忆 =====
  const memories = loadAgentMemories(agentId)
  if (memories.length > 0) {
    sections.push(`# 你的长期记忆
以下是你之前保存的重要信息：

${memories.join('\n\n')}`)
  }

  // ===== 6. 知识库 =====
  const knowledge = loadRelevantKnowledge(agent.focusAreas || [])
  if (knowledge.length > 0) {
    sections.push(`# 知识库参考
以下是与你相关的知识条目：

${knowledge.join('\n\n')}`)
  }

  // ===== 7. 工作区上下文 =====
  try {
    const workspaces = listWorkspaces()
    const ws = workspaces.find(w => w.id === workspaceId)
    if (ws) {
      sections.push(`# 当前项目
- 项目名称: ${ws.name}
- 项目路径: ${ws.path}
- 项目描述: ${ws.description}

你需要在这个项目上下文中工作。当需要读取或修改文件时，路径基于 ${ws.path}。`)
    }
  } catch { /* ignore */ }

  // ===== 8. 团队信息 =====
  try {
    const workspaces = listWorkspaces()
    const ws = workspaces.find(w => w.id === workspaceId)
    if (ws) {
      const teamInfo: string[] = []
      if (ws.orchestratorId) {
        try {
          const orch = readAgent(ws.orchestratorId)
          teamInfo.push(`- 指挥官: ${orch.name} — ${orch.description}`)
        } catch { /* ignore */ }
      }
      for (const memberId of ws.agents || []) {
        if (memberId === agentId || memberId === ws.orchestratorId) continue
        try {
          const member = readAgent(memberId)
          teamInfo.push(`- 成员: ${member.name} — ${member.description}`)
        } catch { /* ignore */ }
      }
      if (teamInfo.length > 0) {
        const role = ws.orchestratorId === agentId
          ? '你是这个团队的指挥官，负责协调其他成员。'
          : '你是这个团队的成员之一，需要配合指挥官和其他成员完成任务。'
        sections.push(`# 团队
${role}

团队组成：
${teamInfo.join('\n')}`)
      }
    }
  } catch { /* ignore */ }

  // ===== 9. 团队协作计划 =====
  if (taskPlan) {
    const myTask = taskPlan.tasks.find(t => t.agentId === agentId)
    const otherTasks = taskPlan.tasks.filter(t => t.agentId !== agentId)

    const planLines: string[] = [
      `## 任务概述\n${taskPlan.summary}`,
    ]

    if (myTask) {
      planLines.push(`## 你的任务\n${myTask.task}`)
    }

    if (otherTasks.length > 0) {
      planLines.push(`## 其他成员的任务（供参考，了解全局）\n${
        otherTasks.map(t => `- **${t.agentName}**: ${t.task}`).join('\n')
      }`)
      planLines.push(`你可以参考其他成员的分工来协调自己的工作，但只需要专注完成自己的任务。`)
    }

    sections.push(`# 团队协作计划\n${planLines.join('\n\n')}`)
  }

  // ===== 10. 当前任务 =====
  if (taskContext) {
    sections.push(`# 当前分派给你的任务
${taskContext}`)
  }

  // ===== 11. 工具使用指引 =====
  // 注意：具体的 MCP/内置工具列表由 workflow.ts 在运行时动态注入到 prompt 末尾
  // 这里只提供工具使用的一般指引
  sections.push(`# 工具使用指引
你有丰富的工具可以使用（包括文件读写、浏览器控制、网络请求、MCP 工具等）。
工具列表会在运行时自动注入到 prompt 末尾。
使用工具时，先思考需要什么信息，再调用对应工具获取，最后基于结果给出回答。`)

  // ===== 12. TODO 格式 =====
  sections.push(`# 任务输出格式
执行多步骤任务时，请按以下格式拆分：
- [ ] 待处理任务
- [~] 进行中任务
- [x] 已完成任务

每完成一步就更新状态。`)

  return sections.join('\n\n')
}

// 工具描述
function getToolDescription(tool: string): string {
  const descs: Record<string, string> = {
    Read: '读取文件内容，参数: 文件路径',
    Write: '写入文件，参数: 文件路径 + 内容',
    Edit: '编辑文件指定部分，参数: 文件路径 + 旧文本 + 新文本',
    Bash: '执行 shell 命令，参数: 命令字符串',
    Grep: '搜索文件内容，参数: 正则 + 路径',
    Glob: '按模式搜索文件名，参数: glob 模式',
    WebSearch: '搜索互联网，参数: 查询关键词',
    WebFetch: '获取网页内容，参数: URL',
  }
  return descs[tool] || '通用工具'
}

// 加载 Agent 的长期记忆
function loadAgentMemories(agentId: string): string[] {
  const memories: string[] = []
  try {
    const agentDir = path.join(MEMORY_DIR, agentId)
    if (!fs.existsSync(agentDir)) return memories
    const files = fs.readdirSync(agentDir).filter(f => f.endsWith('.md'))
    for (const file of files.slice(0, 10)) { // 最多加载10条
      const content = fs.readFileSync(path.join(agentDir, file), 'utf-8')
      memories.push(`### ${file.replace('.md', '')}\n${content.slice(0, 500)}`)
    }
  } catch { /* ignore */ }
  return memories
}

// 加载相关知识
function loadRelevantKnowledge(focusAreas: string[]): string[] {
  const items: string[] = []
  try {
    if (!fs.existsSync(KNOWLEDGE_DIR)) return items
    const files = fs.readdirSync(KNOWLEDGE_DIR).filter(f => f.endsWith('.json'))
    for (const file of files.slice(0, 5)) {
      const raw = fs.readFileSync(path.join(KNOWLEDGE_DIR, file), 'utf-8')
      const data = JSON.parse(raw)
      items.push(`### ${data.title || file}\n${(data.content || '').slice(0, 300)}`)
    }
  } catch { /* ignore */ }
  return items
}
