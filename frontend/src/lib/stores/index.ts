import { create } from 'zustand'

// ========== 类型定义 ==========

export interface Agent {
  id: string
  name: string
  description: string
  model: string             // 支持 "sonnet,opus" 多模型
  tools: string[]           // 允许使用的工具列表
  skills: string[]          // 绑定的 Skill ID
  status: 'active' | 'inactive'
  source: string            // 来源：custom, claude, openclaw, market
  version: string           // 语义化版本号 "1.0.0"
  focusAreas: string[]      // 关注领域
  approach: string          // 工作方法（Markdown）
  output: string            // 输出格式说明（Markdown）
  systemPrompt: string      // 系统提示词（Markdown）
  createdAt: string
}

export interface Skill {
  id: string
  name: string
  description: string
  category: string
  source: string
  version: string           // "0.1.0"
  tools: string[]           // 需要使用的工具
  triggerKeywords: string[] // 触发关键词
  content: string           // Prompt 模板（Markdown）
  createdAt: string
}

export interface Workspace {
  id: string
  name: string
  path: string
  description: string
  orchestratorId: string    // 指挥官 Agent ID
  agents: string[]          // 参与 Agent ID 列表
  status: 'active' | 'archived'
  createdAt: string
}

// ========== Store 定义 ==========

interface AppStore {
  // 主题
  theme: 'dark' | 'light'
  toggleTheme: () => void

  // 侧边栏
  sidebarCollapsed: boolean
  toggleSidebar: () => void

  // Agent（从 API 加载）
  agents: Agent[]
  agentsLoaded: boolean
  loadAgents: () => Promise<void>
  addAgent: (agent: Agent) => Promise<void>
  updateAgent: (id: string, data: Partial<Agent>) => Promise<void>
  deleteAgent: (id: string) => Promise<void>

  // Skill（从 API 加载）
  skills: Skill[]
  skillsLoaded: boolean
  loadSkills: () => Promise<void>
  addSkill: (skill: Skill) => Promise<void>
  updateSkill: (id: string, data: Partial<Skill>) => Promise<void>
  deleteSkill: (id: string) => Promise<void>

  // Workspace
  activeWorkspace: Workspace | null
  setActiveWorkspace: (ws: Workspace | null) => void
}

export const useAppStore = create<AppStore>((set, get) => ({
  // 主题
  theme: 'dark',
  toggleTheme: () => set((s) => {
    const next = s.theme === 'dark' ? 'light' : 'dark'
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next)
    }
    return { theme: next }
  }),

  // 侧边栏
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  // Agent
  agents: [],
  agentsLoaded: false,
  loadAgents: async () => {
    try {
      const res = await fetch('/api/data/agents')
      const data = await res.json()
      set({ agents: data.agents || [], agentsLoaded: true })
    } catch {
      set({ agentsLoaded: true })
    }
  },
  addAgent: async (agent) => {
    await fetch('/api/data/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(agent),
    })
    await get().loadAgents()
  },
  deleteAgent: async (id) => {
    await fetch(`/api/data/agents?id=${id}`, { method: 'DELETE' })
    await get().loadAgents()
  },
  updateAgent: async (id: string, data: Partial<Agent>) => {
    await fetch('/api/data/agents', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...data }),
    })
    await get().loadAgents()
  },

  // Skill
  skills: [],
  skillsLoaded: false,
  loadSkills: async () => {
    try {
      const res = await fetch('/api/data/skills')
      const data = await res.json()
      set({ skills: data.skills || [], skillsLoaded: true })
    } catch {
      set({ skillsLoaded: true })
    }
  },
  addSkill: async (skill) => {
    await fetch('/api/data/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(skill),
    })
    await get().loadSkills()
  },
  deleteSkill: async (id) => {
    await fetch(`/api/data/skills?id=${id}`, { method: 'DELETE' })
    await get().loadSkills()
  },
  updateSkill: async (id: string, data: Partial<Skill>) => {
    await fetch('/api/data/skills', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...data }),
    })
    await get().loadSkills()
  },

  // Workspace
  activeWorkspace: null,
  setActiveWorkspace: (ws) => set({ activeWorkspace: ws }),
}))
