import { readAgent, readSkill, listWorkspaces } from '@/lib/data-path'

/**
 * 为 Agent 构建完整的 System Prompt
 */
export function buildSystemPrompt(agentId: string, workspaceId: string): string {
  const agent = readAgent(agentId)
  if (!agent) throw new Error(`Agent ${agentId} 不存在`)

  const sections: string[] = []

  // 1. Agent 自身的 System Prompt
  if (agent.systemPrompt) {
    sections.push(`## 你的身份与职责\n${agent.systemPrompt}`)
  } else {
    sections.push(`## 你的身份\n你是 ${agent.name}。${agent.description}`)
  }

  // 2. 工作方法
  if (agent.approach) {
    const approach = Array.isArray(agent.approach) ? agent.approach.join('\n') : agent.approach
    sections.push(`## 工作方法\n${approach}`)
  }

  // 3. 输出格式
  if (agent.output) {
    const output = Array.isArray(agent.output) ? agent.output.join('\n') : agent.output
    sections.push(`## 输出格式\n${output}`)
  }

  // 4. 关注领域
  if (agent.focusAreas?.length > 0) {
    sections.push(`## 关注领域\n${agent.focusAreas.join('、')}`)
  }

  // 5. Skills
  const skillSections: string[] = []
  for (const skillId of agent.skills || []) {
    try {
      const skill = readSkill(skillId)
      if (skill) {
        skillSections.push(`### ${skill.name}\n${skill.content}`)
      }
    } catch { /* skill 可能不存在 */ }
  }
  if (skillSections.length > 0) {
    sections.push(`## 你的技能模板\n${skillSections.join('\n\n')}`)
  }

  // 6. 工作区上下文
  try {
    const workspaces = listWorkspaces()
    const ws = workspaces.find(w => w.id === workspaceId)
    if (ws) {
      sections.push(`## 工作区信息\n- 名称: ${ws.name}\n- 路径: ${ws.path}\n- 描述: ${ws.description}`)
    }
  } catch { /* ignore */ }

  // 7. 可用工具
  if (agent.tools?.length > 0) {
    sections.push(`## 可用工具\n你可以使用以下工具: ${agent.tools.join('、')}`)
  }

  // 8. TODO 输出格式指引
  sections.push(`## 任务输出格式
当执行多步骤任务时，请使用以下格式拆分任务：
- [ ] 待处理任务
- [~] 进行中任务
- [x] 已完成任务

每完成一步就更新状态，方便用户查看进度。`)

  return sections.join('\n\n')
}

/**
 * 构建其他 Agent 角色列表（用于上下文共享）
 */
export function buildTeamContext(orchestratorId: string, agentIds: string[]): string {
  const members: string[] = []
  const orch = readAgent(orchestratorId)
  if (orch) {
    members.push(`- 指挥官: ${orch.name} (${orch.description})`)
  }
  for (const id of agentIds) {
    if (id === orchestratorId) continue
    const agent = readAgent(id)
    if (agent) {
      members.push(`- 成员: ${agent.name} (${agent.description})`)
    }
  }
  if (members.length === 0) return ''
  return `## 团队成员\n你是以下团队的一员：\n${members.join('\n')}`
}
