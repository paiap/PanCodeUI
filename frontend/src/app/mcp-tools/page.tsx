'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Card, Button, Space, Tag, Empty, Spin, message, Modal, Checkbox, Badge,
  Descriptions, Collapse, Tooltip,
} from 'antd'
import {
  ScanOutlined, ImportOutlined, DeleteOutlined, ReloadOutlined,
  ApiOutlined, CloudServerOutlined, ToolOutlined, CheckCircleOutlined,
  InfoCircleOutlined, CloseCircleOutlined, ThunderboltOutlined,
} from '@ant-design/icons'

interface MCPToolConfig {
  name: string
  type: string
  command?: string
  args?: string[]
  url?: string
  env?: Record<string, string>
}

interface ScanSource {
  source: string
  tools: MCPToolConfig[]
}

interface ImportedTool extends MCPToolConfig {
  importedAt: string
}

interface TestResult {
  server: string
  status: 'ok' | 'error'
  tools: string[]
  error?: string
}

export default function MCPToolsPage() {
  const [imported, setImported] = useState<ImportedTool[]>([])
  const [loading, setLoading] = useState(true)
  const [scanSources, setScanSources] = useState<ScanSource[]>([])
  const [scanning, setScanning] = useState(false)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [selectedTools, setSelectedTools] = useState<string[]>([])
  const [importing, setImporting] = useState(false)
  const [detailItem, setDetailItem] = useState<MCPToolConfig | null>(null)
  const [testResults, setTestResults] = useState<Record<string, TestResult>>({})
  const [testing, setTesting] = useState(false)

  const loadImported = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/mcp-tools')
      const data = await res.json()
      setImported(data.tools || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadImported() }, [loadImported])

  // 自动测试连接
  const handleTest = useCallback(async () => {
    setTesting(true)
    try {
      const res = await fetch('/api/mcp-tools?action=test')
      const data = await res.json()
      const map: Record<string, TestResult> = {}
      for (const r of data.results || []) {
        map[r.server] = r
      }
      setTestResults(map)
    } catch {
      message.error('测试连接失败')
    } finally {
      setTesting(false)
    }
  }, [])

  // 首次加载后自动测试
  useEffect(() => {
    if (imported.length > 0 && Object.keys(testResults).length === 0) {
      handleTest()
    }
  }, [imported.length]) // eslint-disable-line

  const handleScan = async () => {
    setScanning(true)
    setSelectedTools([])
    try {
      const res = await fetch('/api/mcp-tools?action=scan')
      const data = await res.json()
      if (!data.sources?.length) {
        message.info('未扫描到任何 MCP 工具配置')
        setScanSources([])
        return
      }
      setScanSources(data.sources)

      // 找出未导入的工具
      const importedNames = new Set(imported.map(t => t.name))
      const newTools: string[] = []
      for (const src of data.sources) {
        for (const tool of src.tools) {
          if (!importedNames.has(tool.name)) newTools.push(tool.name)
        }
      }
      setSelectedTools(newTools)

      if (newTools.length === 0) {
        message.info('所有 MCP 工具已导入')
      } else {
        setImportModalOpen(true)
      }
    } catch {
      message.error('扫描失败')
    } finally {
      setScanning(false)
    }
  }

  const handleImport = async () => {
    if (selectedTools.length === 0) {
      message.warning('请选择要导入的工具')
      return
    }
    setImporting(true)
    try {
      const toolsToImport: MCPToolConfig[] = []
      for (const src of scanSources) {
        for (const tool of src.tools) {
          if (selectedTools.includes(tool.name)) toolsToImport.push(tool)
        }
      }

      await fetch('/api/mcp-tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tools: toolsToImport.map(t => ({ ...t, importedAt: new Date().toISOString().split('T')[0] })) }),
      })

      message.success(`已导入 ${toolsToImport.length} 个 MCP 工具`)
      setImportModalOpen(false)
      loadImported()
    } catch {
      message.error('导入失败')
    } finally {
      setImporting(false)
    }
  }

  const handleDelete = async (name: string) => {
    try {
      await fetch(`/api/mcp-tools?name=${encodeURIComponent(name)}`, { method: 'DELETE' })
      message.success('已删除')
      loadImported()
    } catch {
      message.error('删除失败')
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'http': return 'blue'
      case 'stdio': return 'green'
      case 'sse': return 'purple'
      default: return 'default'
    }
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'http': return 'HTTP'
      case 'stdio': return 'STDIO'
      case 'sse': return 'SSE'
      default: return type.toUpperCase()
    }
  }

  // 统计
  const totalImported = imported.length

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            MCP 工具库
          </h1>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>
            管理和导入 MCP (Model Context Protocol) 工具服务器
          </p>
        </div>
        <Space>
          <Button
            icon={<ScanOutlined />}
            onClick={handleScan}
            loading={scanning}
          >
            扫描本地配置
          </Button>
          <Button icon={<ReloadOutlined />} onClick={loadImported}>刷新</Button>
        </Space>
      </div>

      {/* 统计卡片 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CloudServerOutlined style={{ fontSize: 24, color: 'var(--accent-primary)' }} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>{totalImported}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>已导入工具</div>
            </div>
          </div>
        </Card>
        <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CheckCircleOutlined style={{ fontSize: 24, color: '#10b981' }} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#10b981' }}>
                {Object.values(testResults).filter(r => r.status === 'ok').length}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>连接正常</div>
            </div>
          </div>
        </Card>
        <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <CloseCircleOutlined style={{ fontSize: 24, color: '#ef4444' }} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#ef4444' }}>
                {Object.values(testResults).filter(r => r.status === 'error').length}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>连接异常</div>
            </div>
          </div>
        </Card>
        <Card size="small" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ThunderboltOutlined style={{ fontSize: 24, color: 'var(--accent-cyan)' }} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
                {Object.values(testResults).filter(r => r.status === 'ok').reduce((s, r) => s + r.tools.length, 0)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>可用工具总数</div>
            </div>
          </div>
        </Card>
      </div>

      {/* 已导入工具列表 */}
      <Spin spinning={loading}>
        {imported.length === 0 && !loading ? (
          <Card style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)' }}>
            <Empty
              description='暂无 MCP 工具，点击「扫描本地配置」导入'
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              style={{ padding: 40 }}
            />
          </Card>
        ) : (
          <Space direction="vertical" style={{ width: '100%' }} size={10}>
            {imported.map((tool) => {
              const tr = testResults[tool.name]
              const isOk = tr?.status === 'ok'
              const isErr = tr?.status === 'error'
              return (
                <Card
                  key={tool.name}
                  size="small"
                  hoverable
                  style={{
                    background: 'var(--bg-card)',
                    border: `1px solid ${isErr ? 'rgba(239,68,68,0.3)' : isOk ? 'rgba(16,185,129,0.2)' : 'var(--border-primary)'}`,
                    cursor: 'pointer',
                  }}
                  styles={{ body: { padding: '12px 16px' } }}
                  onClick={() => setDetailItem(tool)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 8,
                      background: isErr
                        ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                        : isOk
                          ? 'linear-gradient(135deg, #10b981, #06b6d4)'
                          : 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'white', fontSize: 16, flexShrink: 0,
                    }}>
                      {isErr ? <CloseCircleOutlined /> : isOk ? <CheckCircleOutlined /> : <CloudServerOutlined />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{tool.name}</span>
                        <Tag color={getTypeColor(tool.type)} style={{ fontSize: 10, margin: 0 }}>
                          {getTypeLabel(tool.type)}
                        </Tag>
                        {tr && (
                          <Tag color={isOk ? 'success' : 'error'} style={{ fontSize: 10, margin: 0 }}>
                            {isOk ? `${tr.tools.length} 工具可用` : '连接失败'}
                          </Tag>
                        )}
                        {testing && !tr && (
                          <Tag color="processing" style={{ fontSize: 10, margin: 0 }}>
                            <Spin size="small" /> 测试中
                          </Tag>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {tool.type === 'http' ? tool.url : `${tool.command} ${(tool.args || []).join(' ')}`}
                      </div>
                      {isErr && tr?.error && (
                        <div style={{ fontSize: 11, color: '#ef4444', marginTop: 2 }}>
                          {tr.error}
                        </div>
                      )}
                    </div>
                    <Space size={4}>
                      <Tooltip title="详情">
                        <Button type="text" size="small" icon={<InfoCircleOutlined />}
                          onClick={(e) => { e.stopPropagation(); setDetailItem(tool) }}
                          style={{ color: 'var(--text-secondary)' }}
                        />
                      </Tooltip>
                      <Tooltip title="删除">
                        <Button type="text" size="small" danger icon={<DeleteOutlined />}
                          onClick={(e) => {
                            e.stopPropagation()
                            Modal.confirm({
                              title: `删除 ${tool.name}?`,
                              content: '删除后可重新扫描导入',
                              onOk: () => handleDelete(tool.name),
                            })
                          }}
                        />
                      </Tooltip>
                    </Space>
                  </div>
                </Card>
              )
            })}
          </Space>
        )}
      </Spin>

      {/* 扫描导入 Modal */}
      <Modal
        title="扫描到的 MCP 工具"
        open={importModalOpen}
        onCancel={() => setImportModalOpen(false)}
        width={640}
        footer={[
          <Button key="cancel" onClick={() => setImportModalOpen(false)}>取消</Button>,
          <Button key="import" type="primary" icon={<ImportOutlined />} onClick={handleImport}
            loading={importing} disabled={selectedTools.length === 0}>
            导入选中 ({selectedTools.length})
          </Button>,
        ]}
        styles={{
          body: { background: 'var(--bg-card)', maxHeight: '60vh', overflow: 'auto' },
          header: { background: 'var(--bg-card)', borderBottom: '1px solid var(--border-primary)' },
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            共扫描到 {scanSources.reduce((a, s) => a + s.tools.length, 0)} 个工具，{selectedTools.length} 个新工具待导入
          </span>
          <Space>
            <Button size="small" onClick={() => {
              const importedNames = new Set(imported.map(t => t.name))
              const all = scanSources.flatMap(s => s.tools).filter(t => !importedNames.has(t.name)).map(t => t.name)
              setSelectedTools(all)
            }}>全选新项</Button>
            <Button size="small" onClick={() => setSelectedTools([])}>清空</Button>
          </Space>
        </div>

        {scanSources.map((src) => (
          <div key={src.source} style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
              <CheckCircleOutlined style={{ color: 'var(--accent-green)' }} />
              {src.source} ({src.tools.length} 个工具)
            </div>
            <Space direction="vertical" style={{ width: '100%' }} size={6}>
              {src.tools.map((tool) => {
                const isImported = imported.some(t => t.name === tool.name)
                const isSelected = selectedTools.includes(tool.name)
                return (
                  <div
                    key={tool.name}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '8px 12px', borderRadius: 6,
                      background: isImported ? 'var(--bg-hover)' : isSelected ? 'rgba(99,102,241,0.08)' : 'var(--bg-card)',
                      border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--border-primary)'}`,
                      opacity: isImported ? 0.6 : 1,
                    }}
                  >
                    <Checkbox
                      checked={isImported || isSelected}
                      disabled={isImported}
                      onChange={(e) => {
                        if (isImported) return
                        if (e.target.checked) setSelectedTools([...selectedTools, tool.name])
                        else setSelectedTools(selectedTools.filter(n => n !== tool.name))
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <span style={{ fontWeight: 500, fontSize: 13, color: 'var(--text-primary)' }}>{tool.name}</span>
                      <Tag color={getTypeColor(tool.type)} style={{ marginLeft: 8, fontSize: 10 }}>{getTypeLabel(tool.type)}</Tag>
                      {isImported && <Tag color="blue" style={{ fontSize: 10 }}>已导入</Tag>}
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                      {tool.type === 'http' ? tool.url?.slice(0, 40) : tool.command}
                    </span>
                  </div>
                )
              })}
            </Space>
          </div>
        ))}
      </Modal>

      {/* 详情抽屉式 Modal */}
      <Modal
        title={detailItem ? `MCP 工具: ${detailItem.name}` : '工具详情'}
        open={!!detailItem}
        onCancel={() => setDetailItem(null)}
        footer={null}
        width={560}
        styles={{
          body: { background: 'var(--bg-card)' },
          header: { background: 'var(--bg-card)', borderBottom: '1px solid var(--border-primary)' },
        }}
      >
        {detailItem && (
          <Descriptions column={1} size="small" bordered
            styles={{
              label: { background: 'var(--bg-hover)', color: 'var(--text-muted)', width: 100 },
              content: { color: 'var(--text-primary)' },
            }}
          >
            <Descriptions.Item label="名称">{detailItem.name}</Descriptions.Item>
            <Descriptions.Item label="类型"><Tag color={getTypeColor(detailItem.type)}>{getTypeLabel(detailItem.type)}</Tag></Descriptions.Item>
            {detailItem.command && <Descriptions.Item label="命令"><code style={{ fontFamily: 'monospace', fontSize: 12 }}>{detailItem.command}</code></Descriptions.Item>}
            {detailItem.args && detailItem.args.length > 0 && (
              <Descriptions.Item label="参数">
                <Space wrap>{detailItem.args.map((a, i) => <Tag key={i} style={{ fontFamily: 'monospace', fontSize: 11 }}>{a}</Tag>)}</Space>
              </Descriptions.Item>
            )}
            {detailItem.url && <Descriptions.Item label="URL"><code style={{ fontFamily: 'monospace', fontSize: 12, wordBreak: 'break-all' }}>{detailItem.url}</code></Descriptions.Item>}
            {detailItem.env && Object.keys(detailItem.env).length > 0 && (
              <Descriptions.Item label="环境变量">
                <pre style={{ margin: 0, fontSize: 11, fontFamily: 'monospace', color: 'var(--text-primary)' }}>
                  {JSON.stringify(detailItem.env, null, 2)}
                </pre>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  )
}
