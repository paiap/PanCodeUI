'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Card, Button, Input, Space, Empty, Modal, Form, Tree, Spin, message, Steps, Checkbox, Tag, Avatar } from 'antd'
import {
  PlusOutlined, RightOutlined, FolderOutlined, FileOutlined,
  FolderOpenOutlined, ReloadOutlined, EyeOutlined, DeleteOutlined,
  ThunderboltOutlined, CheckCircleOutlined,
} from '@ant-design/icons'
import type { TreeProps } from 'antd'
import { useAppStore } from '@/lib/stores'
import DirectoryPicker from '@/components/common/DirectoryPicker'

interface WorkspaceItem {
  id: string
  name: string
  path: string
  description: string
  orchestratorId: string
  agents: string[]
  createdAt: string
}

interface FileItem {
  name: string
  path: string
  type: 'directory' | 'file'
  extension?: string
  size?: number
}

// 格式化文件大小
function formatSize(bytes?: number) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

export default function WorkspacesPage() {
  const router = useRouter()
  const { agents, loadAgents } = useAppStore()

  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)

  // 文件浏览状态
  const [browsingWs, setBrowsingWs] = useState<WorkspaceItem | null>(null)
  const [currentPath, setCurrentPath] = useState('')
  const [items, setItems] = useState<FileItem[]>([])
  const [browsing, setBrowsing] = useState(false)
  const [previewFile, setPreviewFile] = useState<{ name: string; content: string; extension: string } | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)

  // 启动工作流状态
  const [launchModalOpen, setLaunchModalOpen] = useState(false)
  const [launchWorkspace, setLaunchWorkspace] = useState<WorkspaceItem | null>(null)
  const [currentStep, setCurrentStep] = useState(0)
  const [selectedOrchestratorId, setSelectedOrchestratorId] = useState<string>('')
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([])
  const [launching, setLaunching] = useState(false)

  // 加载工作区列表
  const loadWorkspaces = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/data/workspaces')
      const data = await res.json()
      setWorkspaces(data.workspaces || [])
    } catch {
      message.error('加载工作区失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWorkspaces()
    loadAgents()
  }, [loadWorkspaces, loadAgents])

  // 创建工作区
  const handleCreate = async (values: { name: string; path: string; description: string }) => {
    try {
      const res = await fetch('/api/data/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const data = await res.json()
      setShowCreate(false)
      message.success('工作区已创建')
      // 刷新列表并进入浏览
      await loadWorkspaces()
      if (data.workspace) handleBrowse(data.workspace)
    } catch {
      message.error('创建失败')
    }
  }

  // 删除工作区
  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/data/workspaces?id=${id}`, { method: 'DELETE' })
      message.success('已删除')
      loadWorkspaces()
    } catch {
      message.error('删除失败')
    }
  }

  // 浏览文件目录
  const handleBrowse = async (ws: WorkspaceItem) => {
    setBrowsingWs(ws)
    setCurrentPath(ws.path)
    setPreviewFile(null)
    await loadDirectory(ws.path)
  }

  const loadDirectory = async (dirPath: string) => {
    setBrowsing(true)
    try {
      const res = await fetch(`/api/fs?action=browse&path=${encodeURIComponent(dirPath)}`)
      const data = await res.json()
      if (data.error) {
        message.error(data.error)
        setItems([])
      } else {
        setCurrentPath(data.path)
        setItems(data.items || [])
      }
    } catch {
      message.error('读取目录失败')
    } finally {
      setBrowsing(false)
    }
  }

  // 预览文件
  const handlePreview = async (filePath: string) => {
    setPreviewLoading(true)
    try {
      const res = await fetch(`/api/fs?action=read&path=${encodeURIComponent(filePath)}`)
      const data = await res.json()
      if (data.error) {
        message.error(data.error)
      } else {
        setPreviewFile({ name: data.name, content: data.content, extension: data.extension })
      }
    } catch {
      message.error('读取文件失败')
    } finally {
      setPreviewLoading(false)
    }
  }

  // 退出浏览
  const exitBrowse = () => {
    setBrowsingWs(null)
    setItems([])
    setPreviewFile(null)
    setCurrentPath('')
  }

  // 打开启动工作流模态框（已配置则直接进聊天）
  const openLaunchModal = (ws: WorkspaceItem) => {
    if (ws.orchestratorId) {
      router.push(`/workflows/${ws.id}/chat`)
      return
    }
    setLaunchWorkspace(ws)
    setSelectedOrchestratorId('')
    setSelectedAgentIds([])
    setCurrentStep(0)
    setLaunchModalOpen(true)
  }

  // 确认启动工作流
  const handleConfirmLaunch = async () => {
    if (!launchWorkspace || !selectedOrchestratorId) {
      message.error('请选择指挥官')
      return
    }

    setLaunching(true)
    try {
      // 更新工作区配置
      await fetch('/api/data/workspaces', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: launchWorkspace.id,
          orchestratorId: selectedOrchestratorId,
          agents: selectedAgentIds,
        }),
      })

      message.success('工作流启动成功')
      setLaunchModalOpen(false)

      // 导航到工作流聊天页面
      router.push(`/workflows/${launchWorkspace.id}/chat`)
    } catch {
      message.error('启动失败')
    } finally {
      setLaunching(false)
    }
  }

  // 文件树数据
  const treeData: TreeProps['treeData'] = items.map(item => ({
    key: item.path,
    title: (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {item.type === 'directory'
          ? <FolderOutlined style={{ color: 'var(--accent-orange)' }} />
          : <FileOutlined style={{ color: 'var(--text-muted)' }} />
        }
        <span>{item.name}</span>
        {item.size && <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{formatSize(item.size)}</span>}
      </span>
    ),
    isLeaf: item.type === 'file',
  }))

  // 获取活跃的Agent
  const activeAgents = agents.filter(a => a.status === 'active')

  // 获取可参与的Agent（排除已选中的指挥官）
  const availableAgents = selectedOrchestratorId
    ? activeAgents.filter(a => a.id !== selectedOrchestratorId)
    : activeAgents

  // ========== 渲染：文件浏览模式 ==========
  if (browsingWs) {
    return (
      <div style={{ animation: 'fade-in 0.3s ease forwards' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <Button type="text" onClick={exitBrowse} style={{ color: 'var(--text-secondary)', marginBottom: 4, padding: 0 }}>
              ← 返回工作区列表
            </Button>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              {browsingWs.name}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
              {browsingWs.path !== currentPath && (
                <span
                  style={{ fontSize: 12, color: 'var(--accent-primary)', cursor: 'pointer' }}
                  onClick={() => loadDirectory(browsingWs.path)}
                >
                  根目录
                </span>
              )}
              {(() => {
                const base = browsingWs.path
                const relative = currentPath.startsWith(base) ? currentPath.slice(base.length).replace(/^\//, '') : ''
                if (!relative) return null
                const parts = relative.split(/[/\\]/).filter(Boolean)
                return parts.map((part, idx) => {
                  const isLast = idx === parts.length - 1
                  const partPath = base + '/' + parts.slice(0, idx + 1).join('/')
                  return (
                    <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>/</span>
                      {isLast ? (
                        <span style={{ fontSize: 12, color: 'var(--text-primary)', fontWeight: 500 }}>{part}</span>
                      ) : (
                        <span
                          style={{ fontSize: 12, color: 'var(--accent-primary)', cursor: 'pointer' }}
                          onClick={() => loadDirectory(partPath)}
                        >
                          {part}
                        </span>
                      )}
                    </span>
                  )
                })
              })()}
            </div>
          </div>
          <Space>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => loadDirectory(currentPath)}>刷新</Button>
          </Space>
        </div>

        <div style={{ display: 'flex', gap: 16, height: 'calc(100vh - 200px)' }}>
          {/* 左侧：文件目录树 */}
          <Card
            title={<span style={{ fontSize: 13, fontWeight: 600 }}>文件目录</span>}
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              width: 320,
              flexShrink: 0,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            styles={{ body: { flex: 1, overflow: 'auto', padding: '8px 12px' } }}
          >
            {browsing ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spin /></div>
            ) : items.length > 0 ? (
              <>
                {currentPath !== browsingWs.path && (
                  <div
                    onClick={() => loadDirectory(currentPath.split(/[/\\]/).slice(0, -1).join('/') || '/')}
                    style={{ padding: '4px 8px', cursor: 'pointer', color: 'var(--accent-primary)', fontSize: 12, marginBottom: 4 }}
                  >
                    ← 上级目录
                  </div>
                )}
                <Tree
                  treeData={treeData}
                  selectable={false}
                  onClick={(_e, node) => {
                    const item = items.find(i => i.path === (node as { key: string }).key)
                    if (!item) return
                    if (item.type === 'directory') loadDirectory(item.path)
                    else handlePreview(item.path)
                  }}
                />
              </>
            ) : (
              <Empty description="空目录" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>

          {/* 右侧：文件预览 */}
          <Card
            title={
              previewFile
                ? <span style={{ fontSize: 13, fontWeight: 600 }}>预览：{previewFile.name}</span>
                : <span style={{ fontSize: 13, fontWeight: 600 }}>文件预览</span>
            }
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              flex: 1,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            styles={{ body: { flex: 1, overflow: 'auto', padding: 12 } }}
          >
            {previewLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spin /></div>
            ) : previewFile ? (
              <pre style={{
                margin: 0, padding: 12, fontSize: 12, fontFamily: 'monospace',
                background: 'var(--bg-hover)', borderRadius: 8,
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                color: 'var(--text-primary)', lineHeight: 1.6,
                maxHeight: '100%', overflow: 'auto',
              }}>
                {previewFile.content}
              </pre>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                <EyeOutlined style={{ fontSize: 32, marginBottom: 12 }} />
                <span style={{ fontSize: 13 }}>点击左侧文件进行预览</span>
              </div>
            )}
          </Card>
        </div>
      </div>
    )
  }

  // ========== 渲染：工作区列表 ==========
  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>选择工作区</h1>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>选择一个本地项目目录作为工作区</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}
          style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}
        >
          新建工作区
        </Button>
      </div>

      {/* 创建弹窗 */}
      <Modal
        title="新建工作区"
        open={showCreate}
        onCancel={() => setShowCreate(false)}
        footer={null}
        style={{ top: 20 }}
      >
        <Form layout="vertical" onFinish={handleCreate} requiredMark={false}>
          <Form.Item label="工作区名称" name="name" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例如：我的项目" />
          </Form.Item>
          <Form.Item label="项目路径" name="path" rules={[{ required: true, message: '请选择项目路径' }]}>
            <DirectoryPicker placeholder="点击选择项目目录" />
          </Form.Item>
          <Form.Item label="描述" name="description">
            <Input placeholder="项目简介..." />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Space>
              <Button type="primary" htmlType="submit" style={{ boxShadow: '0 0 15px rgba(99,102,241,0.3)' }}>
                创建并浏览
              </Button>
              <Button onClick={() => setShowCreate(false)}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 启动工作流弹窗 */}
      <Modal
        title="启动 AI 工作流"
        open={launchModalOpen}
        onCancel={() => setLaunchModalOpen(false)}
        footer={null}
        width={700}
        style={{ top: 20 }}
      >
        {launchWorkspace && (
          <div>
            <Steps
              current={currentStep}
              size="small"
              style={{ marginBottom: 24 }}
              items={[
                { title: '确认工作区' },
                { title: '选择指挥官' },
                { title: '选择参与 Agent' },
                { title: '确认启动' },
              ]}
            />

            <div style={{ minHeight: 320 }}>
              {/* Step 1: 确认工作区 */}
              {currentStep === 0 && (
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
                    确认工作区信息
                  </h3>
                  <Card
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-primary)',
                      marginBottom: 16,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div
                        style={{
                          width: 56, height: 56, borderRadius: 14,
                          background: 'linear-gradient(135deg, #10b981, #06b6d4)', color: 'white',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 24,
                          boxShadow: '0 0 12px rgba(16,185,129,0.2)',
                        }}
                      >
                        <FolderOutlined />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--text-primary)' }}>
                          {launchWorkspace.name}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                          {launchWorkspace.description}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, fontFamily: 'monospace' }}>
                          {launchWorkspace.path}
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              )}

              {/* Step 2: 选择指挥官 */}
              {currentStep === 1 && (
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
                    选择指挥官 Agent
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                    {activeAgents.map(agent => (
                      <Card
                        key={agent.id}
                        hoverable
                        onClick={() => setSelectedOrchestratorId(agent.id)}
                        style={{
                          background: 'var(--bg-card)',
                          border: selectedOrchestratorId === agent.id
                            ? '2px solid var(--accent-primary)'
                            : '1px solid var(--border-primary)',
                          cursor: 'pointer',
                          position: 'relative',
                        }}
                        styles={{ body: { padding: 16 } }}
                      >
                        {selectedOrchestratorId === agent.id && (
                          <CheckCircleOutlined
                            style={{
                              position: 'absolute', top: 8, right: 8,
                              color: 'var(--accent-primary)', fontSize: 18,
                            }}
                          />
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                          <Avatar
                            size={40}
                            style={{
                              background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                              fontSize: 16,
                            }}
                          >
                            {agent.name[0]}
                          </Avatar>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>
                              {agent.name}
                            </div>
                            <Tag color="blue">{agent.model}</Tag>
                          </div>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12, lineHeight: 1.5 }}>
                          {agent.description}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {agent.tools.slice(0, 3).map(tool => (
                            <Tag key={tool} color="default">{tool}</Tag>
                          ))}
                          {agent.tools.length > 3 && (
                            <Tag color="default">+{agent.tools.length - 3}</Tag>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                  {activeAgents.length === 0 && (
                    <Empty description="暂无可用 Agent，请先创建并激活 Agent" />
                  )}
                </div>
              )}

              {/* Step 3: 选择参与 Agent */}
              {currentStep === 2 && (
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
                    选择参与 Agent
                  </h3>
                  <Checkbox.Group
                    value={selectedAgentIds}
                    onChange={(vals) => setSelectedAgentIds(vals as string[])}
                    style={{ width: '100%' }}
                  >
                    <Space direction="vertical" style={{ width: '100%' }} size={8}>
                      {availableAgents.map(agent => (
                        <Card
                          key={agent.id}
                          hoverable
                          style={{
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-primary)',
                            cursor: 'pointer',
                          }}
                          styles={{ body: { padding: 12 } }}
                        >
                          <Checkbox value={agent.id} style={{ width: '100%' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 8 }}>
                              <Avatar size={32} style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)' }}>
                                {agent.name[0]}
                              </Avatar>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                                  {agent.name}
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                                  {agent.description}
                                </div>
                              </div>
                              <Tag color="purple">{agent.model}</Tag>
                            </div>
                          </Checkbox>
                        </Card>
                      ))}
                    </Space>
                  </Checkbox.Group>
                  {availableAgents.length === 0 && (
                    <Empty description="暂无其他可用 Agent" />
                  )}
                </div>
              )}

              {/* Step 4: 确认启动 */}
              {currentStep === 3 && (
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
                    确认工作流配置
                  </h3>

                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>工作区</div>
                    <Card
                      size="small"
                      style={{
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-primary)',
                      }}
                    >
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{launchWorkspace.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'monospace' }}>
                        {launchWorkspace.path}
                      </div>
                    </Card>
                  </div>

                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>指挥官</div>
                    {selectedOrchestratorId && (
                      <Card
                        size="small"
                        style={{
                          background: 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(6,182,212,0.1))',
                          border: '1px solid var(--accent-primary)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <Avatar
                            size={36}
                            style={{
                              background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                              fontSize: 14,
                            }}
                          >
                            {agents.find(a => a.id === selectedOrchestratorId)?.name[0]}
                          </Avatar>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                              {agents.find(a => a.id === selectedOrchestratorId)?.name}
                            </div>
                            <Tag color="blue">
                              {agents.find(a => a.id === selectedOrchestratorId)?.model}
                            </Tag>
                          </div>
                        </div>
                      </Card>
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                      参与 Agent ({selectedAgentIds.length})
                    </div>
                    {selectedAgentIds.length > 0 ? (
                      <Space direction="vertical" style={{ width: '100%' }} size={8}>
                        {selectedAgentIds.map(agentId => {
                          const agent = agents.find(a => a.id === agentId)
                          return agent ? (
                            <Card
                              key={agentId}
                              size="small"
                              style={{
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-primary)',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <Avatar size={28} style={{ background: 'linear-gradient(135deg, #8b5cf6, #ec4899)' }}>
                                  {agent.name[0]}
                                </Avatar>
                                <div style={{ flex: 1 }}>
                                  <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-primary)' }}>
                                    {agent.name}
                                  </div>
                                  <Tag color="purple">{agent.model}</Tag>
                                </div>
                              </div>
                            </Card>
                          ) : null
                        })}
                      </Space>
                    ) : (
                      <Card
                        size="small"
                        style={{
                          background: 'var(--bg-card)',
                          border: '1px dashed var(--border-primary)',
                        }}
                      >
                        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                          未选择参与 Agent
                        </div>
                      </Card>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 底部按钮 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-primary)' }}>
              <Button
                disabled={currentStep === 0}
                onClick={() => setCurrentStep(currentStep - 1)}
              >
                上一步
              </Button>

              {currentStep < 3 ? (
                <Button
                  type="primary"
                  onClick={() => {
                    if (currentStep === 1 && !selectedOrchestratorId) {
                      message.error('请选择指挥官')
                      return
                    }
                    setCurrentStep(currentStep + 1)
                  }}
                  style={{ boxShadow: '0 0 10px rgba(99,102,241,0.25)' }}
                >
                  下一步
                </Button>
              ) : (
                <Button
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  onClick={handleConfirmLaunch}
                  loading={launching}
                  style={{ boxShadow: '0 0 10px rgba(99,102,241,0.25)' }}
                >
                  确认启动
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* 工作区列表 */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spin /></div>
      ) : workspaces.length > 0 ? (
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          {workspaces.map((ws) => (
            <Card
              key={ws.id}
              hoverable
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-primary)',
                cursor: 'pointer',
              }}
              styles={{ body: { padding: 20 } }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div
                  onClick={() => handleBrowse(ws)}
                  style={{
                    width: 48, height: 48, borderRadius: 14,
                    background: 'linear-gradient(135deg, #10b981, #06b6d4)', color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 20, flexShrink: 0,
                    boxShadow: '0 0 12px rgba(16,185,129,0.2)',
                  }}
                >
                  <FolderOutlined />
                </div>
                <div style={{ flex: 1, minWidth: 0 }} onClick={() => handleBrowse(ws)}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{ws.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ws.description}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'monospace' }}>
                    {ws.path}
                  </div>
                </div>
                <Space>
                  <Button size="small" icon={<FolderOpenOutlined />} onClick={() => handleBrowse(ws)}>浏览</Button>
                  <Button
                    size="small"
                    type="primary"
                    icon={<ThunderboltOutlined />}
                    onClick={(e) => { e.stopPropagation(); openLaunchModal(ws) }}
                    style={{ boxShadow: '0 0 10px rgba(99,102,241,0.2)' }}
                  >
                    启动工作流
                  </Button>
                  <Button size="small" danger icon={<DeleteOutlined />} onClick={(e) => { e.stopPropagation(); handleDelete(ws.id) }} />
                </Space>
              </div>
            </Card>
          ))}
        </Space>
      ) : (
        <Empty description="暂无工作区，请创建一个" style={{ marginTop: 60 }} />
      )}
    </div>
  )
}
