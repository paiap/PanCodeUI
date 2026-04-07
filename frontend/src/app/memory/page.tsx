'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, Input, Tag, Button, Space, Empty, Spin, Modal, Descriptions } from 'antd'
import { SearchOutlined, ClockCircleOutlined, EyeOutlined, ReloadOutlined, BookOutlined } from '@ant-design/icons'

interface MemoryItem {
  id: string
  namespace: string
  key: string
  content: string
  preview: string
  createdAt: string
}

export default function MemoryPage() {
  const [memories, setMemories] = useState<MemoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [detailItem, setDetailItem] = useState<MemoryItem | null>(null)

  const loadMemories = useCallback(async () => {
    setLoading(true)
    try {
      const params = search ? `?search=${encodeURIComponent(search)}` : ''
      const res = await fetch(`/api/data/memory${params}`)
      const data = await res.json()
      setMemories(data.memories || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => { loadMemories() }, [loadMemories])

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards', maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>记忆</h1>
          <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>Agent 保存的对话记录和上下文信息</p>
        </div>
        <Button icon={<ReloadOutlined />} onClick={loadMemories}>刷新</Button>
      </div>

      <Input
        placeholder="搜索记忆..."
        prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
        allowClear
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ maxWidth: 320, marginBottom: 20 }}
      />

      <Spin spinning={loading}>
        {memories.length > 0 ? (
          <Space direction="vertical" style={{ width: '100%' }} size={12}>
            {memories.map((mem) => (
              <Card
                key={mem.id}
                hoverable
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-primary)',
                }}
                styles={{ body: { padding: 16 } }}
                onClick={() => setDetailItem(mem)}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 8,
                    background: 'rgba(99,102,241,0.1)', color: '#6366f1',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 16, flexShrink: 0,
                  }}>
                    <BookOutlined />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{mem.key}</div>
                    <div style={{
                      fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5,
                      overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box',
                      WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    }}>
                      {mem.preview}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      <Tag style={{ background: 'rgba(139,92,246,0.1)', color: '#8b5cf6', border: 'none', fontSize: 10, padding: '0 6px' }}>
                        {mem.namespace}
                      </Tag>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        <ClockCircleOutlined style={{ marginRight: 4 }} />{mem.createdAt}
                      </span>
                    </div>
                  </div>
                  <Button type="text" size="small" icon={<EyeOutlined />}
                    style={{ color: 'var(--text-secondary)', flexShrink: 0 }}
                    onClick={(e) => { e.stopPropagation(); setDetailItem(mem) }}
                  />
                </div>
              </Card>
            ))}
          </Space>
        ) : (
          <Empty description={loading ? '加载中...' : '没有找到匹配的记忆'} style={{ marginTop: 60 }} />
        )}
      </Spin>

      {/* 详情 Modal */}
      <Modal
        title={detailItem ? `记忆详情: ${detailItem.key}` : '记忆详情'}
        open={!!detailItem}
        onCancel={() => setDetailItem(null)}
        footer={null}
        width={640}
        styles={{
          body: { background: 'var(--bg-card)' },
          header: { background: 'var(--bg-card)', borderBottom: '1px solid var(--border-primary)' },
        }}
      >
        {detailItem && (
          <div>
            <Descriptions column={1} size="small" bordered
              styles={{
                label: { background: 'var(--bg-hover)', color: 'var(--text-muted)', width: 80 },
                content: { color: 'var(--text-primary)' },
              }}
            >
              <Descriptions.Item label="命名空间">{detailItem.namespace}</Descriptions.Item>
              <Descriptions.Item label="键名">{detailItem.key}</Descriptions.Item>
              <Descriptions.Item label="保存时间">{detailItem.createdAt}</Descriptions.Item>
            </Descriptions>
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>内容</div>
              <pre style={{
                background: 'var(--bg-hover)', border: '1px solid var(--border-primary)',
                borderRadius: 8, padding: 12, fontSize: 13, lineHeight: 1.6,
                color: 'var(--text-primary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                maxHeight: 400, overflowY: 'auto',
              }}>
                {detailItem.content}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
