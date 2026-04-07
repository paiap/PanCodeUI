'use client'

import { useState, useEffect } from 'react'
import {
  Card,
  Button,
  Input,
  Space,
  Form,
  message,
  Tag,
  Badge,
  Checkbox,
  Spin,
  Tabs,
  Drawer,
  Divider,
  Modal,
  Radio,
} from 'antd'
import {
  SaveOutlined,
  BulbOutlined,
  InfoCircleOutlined,
  ImportOutlined,
  CloudDownloadOutlined,
  PlusOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  CheckOutlined,
  EditOutlined,
  StarOutlined,
  StarFilled,
  SafetyOutlined,
} from '@ant-design/icons'
import type { Agent, Skill } from '@/lib/stores'
import { useAppStore } from '@/lib/stores'

interface ScanAgent {
  id: string
  name: string
  description: string
  model: string
  tools: string[]
  focusAreas: string[]
  approach: string
  output: string
  content: string
  filePath: string
  source: string
  skills?: string[]
}

interface ScanSkill {
  id: string
  name: string
  description: string
  category: string
  tools: string[]
  version: string
  content: string
  filePath: string
  source: string
}

interface ScanResponse {
  agents: ScanAgent[]
  skills: ScanSkill[]
  error?: string
}

const scanSources = [
  { key: 'claude', label: 'Claude', icon: '🤖', desc: '~/.claude/agents + skills' },
  { key: 'openclaw', label: 'OpenClaw', icon: '🐾', desc: '~/.openclaw/agents + skills' },
  { key: 'codex', label: 'Codex', icon: '⚡', desc: '~/.codex/' },
]

// 供应商预设模板
const providerPresets = [
  { name: 'Claude (Anthropic)', baseUrl: 'https://api.anthropic.com' },
  { name: '智谱 GLM', baseUrl: 'https://open.bigmodel.cn/api/paas/v4' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com' },
  { name: '自定义', baseUrl: '' },
]

interface ProviderItem {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  isDefault: boolean
  createdAt: string
}

export default function SettingsPage() {
  const { agents: existingAgents, skills: existingSkills } = useAppStore()

  const [theme, setTheme] = useState<'dark' | 'light'>(
    typeof document !== 'undefined'
      ? (document.documentElement.getAttribute('data-theme') as 'dark' | 'light') || 'dark'
      : 'dark'
  )

  // 供应商管理
  const [providers, setProviders] = useState<ProviderItem[]>([])
  const [providersLoading, setProvidersLoading] = useState(false)
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingProvider, setEditingProvider] = useState<ProviderItem | null>(null)
  const [addForm, setAddForm] = useState({ name: '', baseUrl: '', apiKey: '' })
  const [editForm, setEditForm] = useState({ name: '', baseUrl: '', apiKey: '' })
  const [selectedPreset, setSelectedPreset] = useState(0)

  // 扫描状态
  const [scanning, setScanning] = useState<string | null>(null)
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null)
  const [importing, setImporting] = useState(false)
  const [selectedAgents, setSelectedAgents] = useState<string[]>([])
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<'agents' | 'skills'>('agents')

  // 详情抽屉状态
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [drawerItem, setDrawerItem] = useState<ScanAgent | ScanSkill | null>(null)
  const [drawerType, setDrawerType] = useState<'agent' | 'skill'>('agent')

  // 检查项目是否已导入
  const isAlreadyImported = (id: string, type: 'agent' | 'skill') => {
    const importedId = `${id}-imported`
    if (type === 'agent') return existingAgents.some(a => a.id === importedId || a.id === id)
    return existingSkills.some(s => s.id === importedId || s.id === id)
  }

  // 加载供应商列表
  const loadProviders = async () => {
    setProvidersLoading(true)
    try {
      const res = await fetch('/api/providers')
      const data = await res.json()
      setProviders(data.providers || [])
    } catch {
      // ignore
    } finally {
      setProvidersLoading(false)
    }
  }

  useEffect(() => {
    loadProviders()
  }, [])

  // 添加供应商
  const handleAddProvider = async () => {
    if (!addForm.name || !addForm.baseUrl) {
      message.warning('请填写名称和 Base URL')
      return
    }
    try {
      await fetch('/api/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      })
      message.success('供应商已添加')
      setAddModalOpen(false)
      setAddForm({ name: '', baseUrl: '', apiKey: '' })
      setSelectedPreset(0)
      loadProviders()
    } catch {
      message.error('添加失败')
    }
  }

  // 删除供应商
  const handleDeleteProvider = async (id: string) => {
    try {
      await fetch(`/api/providers?id=${id}`, { method: 'DELETE' })
      message.success('已删除')
      loadProviders()
    } catch {
      message.error('删除失败')
    }
  }

  // 设为默认
  const handleSetDefault = async (id: string) => {
    try {
      await fetch('/api/providers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, setDefault: true }),
      })
      message.success('已设为默认')
      loadProviders()
    } catch {
      message.error('操作失败')
    }
  }

  // 打开编辑弹窗
  const handleOpenEdit = (p: ProviderItem) => {
    setEditingProvider(p)
    setEditForm({ name: p.name, baseUrl: p.baseUrl, apiKey: '' }) // apiKey 不回显
    setEditModalOpen(true)
  }

  // 保存编辑
  const handleSaveEdit = async () => {
    if (!editingProvider) return
    try {
      const body: Record<string, string> = { id: editingProvider.id, name: editForm.name, baseUrl: editForm.baseUrl }
      if (editForm.apiKey) body.apiKey = editForm.apiKey // 只在有新值时更新
      await fetch('/api/providers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      message.success('已更新')
      setEditModalOpen(false)
      loadProviders()
    } catch {
      message.error('更新失败')
    }
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next)
    }
  }

  // 扫描本地配置
  const handleScan = async (source: string) => {
    setScanning(source)
    setScanResult(null)
    setActiveTab('agents')
    try {
      const res = await fetch(`/api/scan?source=${source}`)
      const data: ScanResponse = await res.json()
      if (data.error || (!data.agents?.length && !data.skills?.length)) {
        message.error(data.error || '未找到可导入的 Agent 或 Skill')
        setScanResult(null)
      } else {
        setScanResult(data)
        // 只选择未导入的项目
        setSelectedAgents(data.agents.filter(a => !isAlreadyImported(a.id, 'agent')).map((a) => a.id))
        setSelectedSkills(data.skills.filter(s => !isAlreadyImported(s.id, 'skill')).map((s) => s.id))
      }
    } catch {
      message.error('扫描失败')
    } finally {
      setScanning(null)
    }
  }

  // 执行导入
  const handleImport = async () => {
    if (!scanResult) return

    const agentsToImport = scanResult.agents.filter((a) => selectedAgents.includes(a.id))
    const skillsToImport = scanResult.skills.filter((s) => selectedSkills.includes(s.id))

    if (agentsToImport.length === 0 && skillsToImport.length === 0) {
      message.warning('请选择要导入的项目')
      return
    }

    setImporting(true)
    try {
      if (agentsToImport.length > 0) {
        await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: agentsToImport, type: 'agent' }),
        })
      }
      if (skillsToImport.length > 0) {
        await fetch('/api/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: skillsToImport, type: 'skill' }),
        })
      }
      message.success(`已导入 ${agentsToImport.length} 个 Agent 和 ${skillsToImport.length} 个 Skill`)
      setScanResult(null)
    } catch {
      message.error('导入失败')
    } finally {
      setImporting(false)
    }
  }

  // 显示详情抽屉
  const showDetail = (item: ScanAgent | ScanSkill, type: 'agent' | 'skill') => {
    setDrawerItem(item)
    setDrawerType(type)
    setDrawerVisible(true)
  }

  // 判断是否为 Agent
  const isAgent = (item: ScanAgent | ScanSkill): item is ScanAgent => {
    return 'model' in item
  }

  // 渲染 Agent 详情
  const renderAgentDetail = (agent: ScanAgent) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>名称</div>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{agent.name}</div>
      </div>

      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>描述</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{agent.description}</div>
      </div>

      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>模型</div>
        <Tag color="blue">{agent.model}</Tag>
      </div>

      {agent.tools?.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>工具</div>
          <Space wrap>
            {agent.tools.map((tool) => (
              <Tag key={tool} color="cyan">
                {tool}
              </Tag>
            ))}
          </Space>
        </div>
      )}

      {agent.focusAreas?.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>关注领域</div>
          <Space wrap>
            {agent.focusAreas.map((area) => (
              <Tag key={area} color="purple">
                {area}
              </Tag>
            ))}
          </Space>
        </div>
      )}

      {agent.skills && agent.skills.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>引用的技能</div>
          <Space wrap>
            {agent.skills.map((skillId) => {
              const skill = scanResult?.skills.find((s) => s.id === skillId)
              return (
                <Tag key={skillId} color="green">
                  {skill?.name || skillId}
                </Tag>
              )
            })}
          </Space>
        </div>
      )}

      {agent.approach && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>工作方法</div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              background: 'var(--bg-hover)',
              padding: 12,
              borderRadius: 6,
              whiteSpace: 'pre-wrap',
              lineHeight: 1.6,
            }}
          >
            {agent.approach}
          </div>
        </div>
      )}

      {agent.output && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>输出格式</div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              background: 'var(--bg-hover)',
              padding: 12,
              borderRadius: 6,
              whiteSpace: 'pre-wrap',
              lineHeight: 1.6,
            }}
          >
            {agent.output}
          </div>
        </div>
      )}

      {agent.content && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>系统提示词</div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              background: 'var(--bg-hover)',
              padding: 12,
              borderRadius: 6,
              whiteSpace: 'pre-wrap',
              lineHeight: 1.6,
              maxHeight: 300,
              overflow: 'auto',
            }}
          >
            {agent.content}
          </div>
        </div>
      )}

      <Divider style={{ margin: 0 }} />

      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>元信息</div>
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
            <span>来源:</span>
            <Tag>{agent.source}</Tag>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
            <span>文件路径:</span>
            <span style={{ fontFamily: 'monospace' }}>{agent.filePath}</span>
          </div>
        </Space>
      </div>
    </div>
  )

  // 渲染 Skill 详情
  const renderSkillDetail = (skill: ScanSkill) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>名称</div>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{skill.name}</div>
      </div>

      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>描述</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{skill.description}</div>
      </div>

      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>分类</div>
        <Tag color="orange">{skill.category}</Tag>
        <Tag color="blue">v{skill.version}</Tag>
      </div>

      {skill.tools?.length > 0 && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>工具</div>
          <Space wrap>
            {skill.tools.map((tool) => (
              <Tag key={tool} color="cyan">
                {tool}
              </Tag>
            ))}
          </Space>
        </div>
      )}

      {skill.content && (
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>内容</div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              background: 'var(--bg-hover)',
              padding: 12,
              borderRadius: 6,
              whiteSpace: 'pre-wrap',
              lineHeight: 1.6,
              maxHeight: 300,
              overflow: 'auto',
            }}
          >
            {skill.content}
          </div>
        </div>
      )}

      <Divider style={{ margin: 0 }} />

      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>元信息</div>
        <Space direction="vertical" size={4} style={{ width: '100%' }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
            <span>来源:</span>
            <Tag>{skill.source}</Tag>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
            <span>文件路径:</span>
            <span style={{ fontFamily: 'monospace' }}>{skill.filePath}</span>
          </div>
        </Space>
      </div>
    </div>
  )

  // 渲染扫描结果列表项
  const renderItem = (
    item: ScanAgent | ScanSkill,
    type: 'agent' | 'skill',
    selected: string[],
    onToggle: (id: string, checked: boolean) => void
  ) => {
    const isSelected = selected.includes(item.id)
    const isAgentItem = type === 'agent'
    const alreadyImported = isAlreadyImported(item.id, type)

    return (
      <div
        key={item.id}
        onClick={() => showDetail(item, type)}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
          padding: 12,
          background: 'var(--bg-card)',
          border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border-primary)'}`,
          borderRadius: 8,
          cursor: 'pointer',
          transition: 'all 0.2s',
          marginBottom: 8,
          opacity: alreadyImported ? 0.6 : 1,
        }}
        onMouseEnter={(e) => {
          if (!alreadyImported) {
            e.currentTarget.style.borderColor = 'var(--accent-primary)'
            e.currentTarget.style.background = 'var(--bg-hover)'
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = isSelected ? 'var(--accent-primary)' : 'var(--border-primary)'
          e.currentTarget.style.background = 'var(--bg-card)'
        }}
      >
        <Checkbox
          checked={isSelected}
          disabled={alreadyImported}
          onChange={(e) => {
            e.stopPropagation()
            onToggle(item.id, e.target.checked)
          }}
          onClick={(e) => e.stopPropagation()}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{item.name}</span>
            {isAgentItem && (item as ScanAgent).model && (
              <Tag color="blue" style={{ fontSize: 11, margin: 0 }}>
                {(item as ScanAgent).model}
              </Tag>
            )}
            {!isAgentItem && (item as ScanSkill).category && (
              <Tag color="orange" style={{ fontSize: 11, margin: 0 }}>
                {(item as ScanSkill).category}
              </Tag>
            )}
            {alreadyImported && (
              <Tag color="default" style={{ fontSize: 11, margin: 0 }}>
                已导入
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.4 }}>
            {item.description ? item.description.slice(0, 100) + (item.description.length > 100 ? '...' : '') : '无描述'}
          </div>
        </div>

        <Button
          type="text"
          size="small"
          onClick={(e) => {
            e.stopPropagation()
            showDetail(item, type)
          }}
          style={{ color: 'var(--text-secondary)' }}
        >
          详情
        </Button>
      </div>
    )
  }

  // 渲染扫描结果 Tab 内容
  const renderScanResultTab = (type: 'agents' | 'skills') => {
    if (!scanResult) return null

    const items = type === 'agents' ? scanResult.agents : scanResult.skills
    const selected = type === 'agents' ? selectedAgents : selectedSkills
    const setSelected = type === 'agents' ? setSelectedAgents : setSelectedSkills

    // 计算新项目（未导入的）数量
    const newItemType = type === 'agents' ? 'agent' : 'skill'
    const newItems = items.filter(item => !isAlreadyImported(item.id, newItemType))

    if (items.length === 0) {
      return (
        <div
          style={{
            textAlign: 'center',
            padding: 40,
            color: 'var(--text-muted)',
            fontSize: 13,
          }}
        >
          未找到可导入的 {type === 'agents' ? 'Agent' : 'Skill'}
        </div>
      )
    }

    return (
      <Spin spinning={importing} tip="正在导入...">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
            找到 {items.length} 个 {type === 'agents' ? 'Agent' : 'Skill'}（{newItems.length} 个新项，已选 {selected.length} 个）
          </span>
          <Space>
            <Button
              size="small"
              onClick={() => setSelected(newItems.map((i) => i.id))}
              disabled={newItems.length === 0 || selected.length === newItems.length}
            >
              全选新项
            </Button>
            <Button
              size="small"
              onClick={() => setSelected([])}
              disabled={selected.length === 0}
            >
              清空
            </Button>
          </Space>
        </div>

        <div style={{ maxHeight: 400, overflowY: 'auto', paddingRight: 8 }}>
          {items.map((item) =>
            renderItem(
              item,
              type === 'agents' ? 'agent' : 'skill',
              selected,
              (id, checked) => {
                if (checked) {
                  setSelected([...selected, id])
                } else {
                  setSelected(selected.filter((s) => s !== id))
                }
              }
            )
          )}
        </div>
      </Spin>
    )
  }

  const tabItems = [
    {
      key: 'agents',
      label: (
        <span>
          Agents
          {scanResult && scanResult.agents.length > 0 && (
            <Badge
              count={scanResult.agents.length}
              style={{ marginLeft: 8, backgroundColor: 'var(--accent-primary)' }}
            />
          )}
        </span>
      ),
      children: renderScanResultTab('agents'),
    },
    {
      key: 'skills',
      label: (
        <span>
          Skills
          {scanResult && scanResult.skills.length > 0 && (
            <Badge
              count={scanResult.skills.length}
              style={{ marginLeft: 8, backgroundColor: 'var(--accent-primary)' }}
            />
          )}
        </span>
      ),
      children: renderScanResultTab('skills'),
    },
  ]

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 900, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>设置</h1>
        <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>模型配置和平台偏好</p>
      </div>

      {/* 一键导入 */}
      <Card
        title={<><ImportOutlined style={{ marginRight: 8 }} />导入 Agent / Skill</>}
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-primary)',
          marginBottom: 20,
        }}
        styles={{ header: { borderBottom: '1px solid var(--border-primary)' } }}
      >
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>
          扫描本地 Claude / OpenClaw / Codex 配置，选择需要的 Agent 和 Skill 导入到本应用
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {scanSources.map((s) => (
            <Card
              key={s.key}
              size="small"
              hoverable
              style={{
                background: 'var(--bg-hover)',
                border: '1px solid var(--border-primary)',
                minWidth: 160,
                flex: 1,
              }}
            >
              <div style={{ fontSize: 20, marginBottom: 4 }}>{s.icon}</div>
              <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)', marginBottom: 2 }}>
                {s.label}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>{s.desc}</div>
              <Button
                type="primary"
                size="small"
                icon={<FolderOpenOutlined />}
                loading={scanning === s.key}
                onClick={() => handleScan(s.key)}
                block
              >
                扫描
              </Button>
            </Card>
          ))}
        </div>

        {/* 扫描结果 - 使用 Tabs */}
        {scanResult && (
          <div style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                扫描结果
              </span>
              <Space>
                <Button size="small" onClick={() => setScanResult(null)}>取消</Button>
                <Button
                  type="primary"
                  size="small"
                  icon={<CloudDownloadOutlined />}
                  onClick={handleImport}
                  loading={importing}
                  disabled={selectedAgents.length === 0 && selectedSkills.length === 0}
                >
                  导入选中 ({selectedAgents.length + selectedSkills.length})
                </Button>
              </Space>
            </div>

            <Tabs
              key={scanResult ? 'has-data' : 'empty'}
              activeKey={activeTab}
              onChange={(key) => setActiveTab(key as 'agents' | 'skills')}
              items={tabItems}
              destroyInactiveTabPane
              style={{ marginBottom: 0 }}
            />
          </div>
        )}
      </Card>

      {/* API 供应商管理 */}
      <Card
        title={<><SafetyOutlined style={{ marginRight: 8 }} />API 供应商管理</>}
        extra={
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setAddModalOpen(true)}>
            添加供应商
          </Button>
        }
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-primary)',
          marginBottom: 20,
        }}
        styles={{ header: { borderBottom: '1px solid var(--border-primary)' } }}
      >
        <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>
          配置多个 AI 供应商的 Base URL 和 API Key。配置文件为安全存储，不会被 Agent 或 Skill 访问。
          {!providersLoading && providers.length > 0 && ` 当前默认：${providers.find(p => p.isDefault)?.name || '未设置'}`}
        </p>

        <Spin spinning={providersLoading}>
          {providers.length === 0 && !providersLoading ? (
            <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>
              暂未配置任何供应商，请点击"添加供应商"开始配置
            </div>
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={10}>
              {providers.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: 12,
                    background: p.isDefault ? 'rgba(99,102,241,0.08)' : 'var(--bg-hover)',
                    border: `1px solid ${p.isDefault ? 'var(--accent-primary)' : 'var(--border-primary)'}`,
                    borderRadius: 8,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                      <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{p.name}</span>
                      {p.isDefault && <Tag color="blue" style={{ fontSize: 10, margin: 0 }}>默认</Tag>}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                      {p.baseUrl}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      API Key: {p.apiKey || '未配置'}
                    </div>
                  </div>
                  <Space size={4}>
                    {!p.isDefault && (
                      <Button type="text" size="small" icon={<StarOutlined />}
                        onClick={() => handleSetDefault(p.id)}
                        style={{ color: 'var(--accent-orange)' }}
                        title="设为默认"
                      />
                    )}
                    {p.isDefault && (
                      <StarFilled style={{ color: 'var(--accent-orange)', fontSize: 14 }} />
                    )}
                    <Button type="text" size="small" icon={<EditOutlined />}
                      onClick={() => handleOpenEdit(p)}
                      style={{ color: 'var(--text-secondary)' }}
                      title="编辑"
                    />
                    <Button type="text" danger size="small" icon={<DeleteOutlined />}
                      onClick={() => handleDeleteProvider(p.id)}
                      title="删除"
                    />
                  </Space>
                </div>
              ))}
            </Space>
          )}
        </Spin>
      </Card>

      {/* 添加供应商弹窗 */}
      <Modal
        title="添加 API 供应商"
        open={addModalOpen}
        onOk={handleAddProvider}
        onCancel={() => { setAddModalOpen(false); setSelectedPreset(0) }}
        okText="添加"
        cancelText="取消"
        styles={{ body: { background: 'var(--bg-card)' }, header: { background: 'var(--bg-card)', borderBottom: '1px solid var(--border-primary)' } }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', marginBottom: 8 }}>选择预设</div>
            <Radio.Group
              value={selectedPreset}
              onChange={(e) => {
                const idx = e.target.value
                setSelectedPreset(idx)
                setAddForm(prev => ({
                  ...prev,
                  name: providerPresets[idx].name,
                  baseUrl: providerPresets[idx].baseUrl,
                }))
              }}
            >
              <Space direction="vertical">
                {providerPresets.map((p, i) => (
                  <Radio key={i} value={i} style={{ color: 'var(--text-primary)' }}>{p.name}</Radio>
                ))}
              </Space>
            </Radio.Group>
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>名称</label>
            <Input value={addForm.name} onChange={e => setAddForm({ ...addForm, name: e.target.value })} placeholder="供应商名称" />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>Base URL</label>
            <Input value={addForm.baseUrl} onChange={e => setAddForm({ ...addForm, baseUrl: e.target.value })} placeholder="https://api.example.com/v1" style={{ fontFamily: 'monospace', fontSize: 12 }} />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>API Key</label>
            <Input.Password value={addForm.apiKey} onChange={e => setAddForm({ ...addForm, apiKey: e.target.value })} placeholder="sk-..." />
          </div>
        </div>
      </Modal>

      {/* 编辑供应商弹窗 */}
      <Modal
        title="编辑供应商"
        open={editModalOpen}
        onOk={handleSaveEdit}
        onCancel={() => setEditModalOpen(false)}
        okText="保存"
        cancelText="取消"
        styles={{ body: { background: 'var(--bg-card)' }, header: { background: 'var(--bg-card)', borderBottom: '1px solid var(--border-primary)' } }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>名称</label>
            <Input value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>Base URL</label>
            <Input value={editForm.baseUrl} onChange={e => setEditForm({ ...editForm, baseUrl: e.target.value })} style={{ fontFamily: 'monospace', fontSize: 12 }} />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>API Key（留空不修改）</label>
            <Input.Password value={editForm.apiKey} onChange={e => setEditForm({ ...editForm, apiKey: e.target.value })} placeholder="输入新的 API Key..." />
          </div>
        </div>
      </Modal>

      {/* 外观 */}
      <Card
        title="外观"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-primary)',
          marginBottom: 20,
        }}
        styles={{ header: { borderBottom: '1px solid var(--border-primary)' } }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 500, fontSize: 13, color: 'var(--text-primary)' }}>主题模式</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>切换暗色/亮色主题</div>
          </div>
          <Button icon={<BulbOutlined />} onClick={toggleTheme}>
            {theme === 'dark' ? '切换亮色' : '切换暗色'}
          </Button>
        </div>
      </Card>

      {/* 关于 */}
      <Card
        title={<><InfoCircleOutlined style={{ marginRight: 8 }} />关于</>}
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-primary)',
        }}
        styles={{ header: { borderBottom: '1px solid var(--border-primary)' } }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>版本</span><span>v0.2.0</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>框架</span><span>Next.js 14 + React 18</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>UI</span><span>Ant Design 5 + Tailwind CSS</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>数据</span><span>文件系统（Markdown + YAML）</span></div>
        </div>
      </Card>

      {/* 详情抽屉 */}
      <Drawer
        title={drawerType === 'agent' ? 'Agent 详情' : 'Skill 详情'}
        placement="right"
        width={600}
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        style={{ background: 'var(--bg-card)' }}
        styles={{
          body: { background: 'var(--bg-card)' },
          header: { background: 'var(--bg-card)', borderBottom: '1px solid var(--border-primary)' },
        }}
      >
        {drawerItem && (
          <>
            {isAgent(drawerItem) ? renderAgentDetail(drawerItem) : renderSkillDetail(drawerItem)}
          </>
        )}
      </Drawer>
    </div>
  )
}
