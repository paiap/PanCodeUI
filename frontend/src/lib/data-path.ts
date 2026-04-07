import path from 'path'
import fs from 'fs'
import matter from 'gray-matter'

// 数据目录根路径（frontend 下的 data/）
const DATA_ROOT = path.join(process.cwd(), 'data')
export const AGENTS_DIR = path.join(DATA_ROOT, 'agents')
export const SKILLS_DIR = path.join(DATA_ROOT, 'skills')
export const WORKSPACES_FILE = path.join(DATA_ROOT, 'workspaces.json')
export const PROVIDERS_FILE = path.join(DATA_ROOT, '.providers.json')

// ========== Agent ==========

export interface AgentFile {
  id: string
  name: string
  description: string
  model: string
  tools: string[]
  skills: string[]
  status: 'active' | 'inactive'
  source: string
  version: string
  focusAreas: string[]
  approach: string
  output: string
  systemPrompt: string
  createdAt: string
}

export function listAgents(): AgentFile[] {
  ensureDir(AGENTS_DIR)
  return fs.readdirSync(AGENTS_DIR).filter(f => f.endsWith('.md')).map(f => readAgent(f.replace('.md', '')))
}

export function readAgent(id: string): AgentFile {
  const raw = fs.readFileSync(path.join(AGENTS_DIR, `${id}.md`), 'utf-8')
  const { data, content } = matter(raw)
  return {
    id,
    name: data.name || id,
    description: data.description || '',
    model: data.model || 'sonnet',
    tools: data.tools || [],
    skills: data.skills || [],
    status: data.status || 'active',
    source: data.source || 'custom',
    version: data.version || '1.0.0',
    focusAreas: data.focusAreas || data.focus_areas || [],
    approach: data.approach || '',
    output: data.output || '',
    systemPrompt: content || '',
    createdAt: data.createdAt || new Date().toISOString().split('T')[0],
  }
}

export function writeAgent(id: string, agent: Omit<AgentFile, 'id'>) {
  ensureDir(AGENTS_DIR)
  const frontmatter: Record<string, unknown> = {
    name: agent.name,
    description: agent.description,
    model: agent.model,
    version: agent.version,
    tools: agent.tools,
    skills: agent.skills,
    status: agent.status,
    source: agent.source,
    focusAreas: agent.focusAreas,
    approach: agent.approach,
    output: agent.output,
    createdAt: agent.createdAt,
  }
  const body = agent.systemPrompt || `# ${agent.name}\n\n${agent.description}`
  fs.writeFileSync(path.join(AGENTS_DIR, `${id}.md`), matter.stringify(body, frontmatter), 'utf-8')
}

export function deleteAgentFile(id: string) {
  const p = path.join(AGENTS_DIR, `${id}.md`)
  if (fs.existsSync(p)) fs.unlinkSync(p)
}

// ========== Skill ==========

export interface SkillFile {
  id: string
  name: string
  description: string
  category: string
  source: string
  version: string
  tools: string[]
  triggerKeywords: string[]
  content: string
  createdAt: string
}

export function listSkills(): SkillFile[] {
  ensureDir(SKILLS_DIR)
  return fs.readdirSync(SKILLS_DIR).filter(f => f.endsWith('.md')).map(f => readSkill(f.replace('.md', ''))).sort((a, b) => a.name.localeCompare(b.name))
}

export function readSkill(id: string): SkillFile {
  const raw = fs.readFileSync(path.join(SKILLS_DIR, `${id}.md`), 'utf-8')
  const { data, content } = matter(raw)
  return {
    id,
    name: data.name || id,
    description: data.description || '',
    category: data.category || 'general',
    source: data.source || 'custom',
    version: data.version || '0.1.0',
    tools: data.tools || [],
    triggerKeywords: data.triggerKeywords || data.trigger_keywords || [],
    content: content || '',
    createdAt: data.createdAt || new Date().toISOString().split('T')[0],
  }
}

export function writeSkill(id: string, skill: Omit<SkillFile, 'id'>) {
  ensureDir(SKILLS_DIR)
  const frontmatter: Record<string, unknown> = {
    name: skill.name,
    description: skill.description,
    category: skill.category,
    source: skill.source,
    version: skill.version,
    tools: skill.tools,
    triggerKeywords: skill.triggerKeywords,
    createdAt: skill.createdAt,
  }
  const body = skill.content || `# ${skill.name}\n\n${skill.description}`
  fs.writeFileSync(path.join(SKILLS_DIR, `${id}.md`), matter.stringify(body, frontmatter), 'utf-8')
}

export function deleteSkillFile(id: string) {
  const p = path.join(SKILLS_DIR, `${id}.md`)
  if (fs.existsSync(p)) fs.unlinkSync(p)
}

// ========== Workspaces ==========

export interface WorkspaceConfig {
  id: string
  name: string
  path: string
  description: string
  orchestratorId: string
  agents: string[]
  status: 'active' | 'archived'
  createdAt: string
}

export function listWorkspaces(): WorkspaceConfig[] {
  ensureFile(WORKSPACES_FILE, '{"workspaces":[]}')
  return JSON.parse(fs.readFileSync(WORKSPACES_FILE, 'utf-8')).workspaces || []
}

export function writeWorkspaces(workspaces: WorkspaceConfig[]) {
  ensureDir(path.dirname(WORKSPACES_FILE))
  fs.writeFileSync(WORKSPACES_FILE, JSON.stringify({ workspaces }, null, 2), 'utf-8')
}

// ========== Providers（安全存储，不被 Agent/Skill 访问）==========

export interface ProviderConfig {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  isDefault: boolean
  createdAt: string
}

export function listProviders(): ProviderConfig[] {
  ensureFile(PROVIDERS_FILE, '{"providers":[]}')
  return JSON.parse(fs.readFileSync(PROVIDERS_FILE, 'utf-8')).providers || []
}

export function writeProviders(providers: ProviderConfig[]) {
  ensureDir(path.dirname(PROVIDERS_FILE))
  fs.writeFileSync(PROVIDERS_FILE, JSON.stringify({ providers }, null, 2), 'utf-8')
}

// ========== 扫描外部配置 ==========

export function scanDirectory(dir: string, pattern: RegExp): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter(f => pattern.test(f))
}

// ========== 工具函数 ==========

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function ensureFile(filePath: string, defaultContent: string) {
  ensureDir(path.dirname(filePath))
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, defaultContent, 'utf-8')
}
