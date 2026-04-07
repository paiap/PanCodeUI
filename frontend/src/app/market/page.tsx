'use client'

import { useAppStore } from '@/lib/stores'
import { useState } from 'react'
import { Card, Button, Tag, Row, Col, Space, message } from 'antd'
import { CheckCircleOutlined, ShopOutlined } from '@ant-design/icons'

const marketAgents = [
  { id: 'ma-1', name: '全栈开发者', description: '精通前后端开发的 AI 全栈工程师，能独立完成从设计到部署的全流程', tags: ['全栈', '开发'] },
  { id: 'ma-2', name: 'DevOps 工程师', description: '自动化 CI/CD 管道、容器编排和基础设施管理专家', tags: ['DevOps', '部署'] },
  { id: 'ma-3', name: '数据分析师', description: '数据清洗、可视化和统计分析专家，擅长 Python 和 SQL', tags: ['数据', '分析'] },
  { id: 'ma-4', name: 'UX 设计师', description: '用户研究和界面设计专家，将用户需求转化为设计方案', tags: ['设计', 'UX'] },
  { id: 'ma-5', name: '项目经理', description: '需求分析、任务拆解和进度跟踪，适合作为工作流指挥官', tags: ['管理', '协调'] },
  { id: 'ma-6', name: '安全顾问', description: '全面的网络安全审计和合规性检查专家', tags: ['安全', '审计'] },
]

export default function MarketPage() {
  const { skills } = useAppStore()
  const [installed, setInstalled] = useState<string[]>([])

  return (
    <div style={{ animation: 'fade-in 0.3s ease forwards' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
          <ShopOutlined style={{ marginRight: 8 }} />Agent 市场
        </h1>
        <p style={{ fontSize: 13, marginTop: 4, color: 'var(--text-secondary)' }}>
          市场功能暂停开发，请使用「一键导入」从本地配置导入 Agent
        </p>
      </div>

      <Row gutter={[16, 16]}>
        {marketAgents.map((ma) => {
          const isInstalled = installed.includes(ma.id)

          return (
            <Col key={ma.id} xs={24} md={12} xl={8}>
              <Card
                hoverable
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-primary)',
                  backdropFilter: 'blur(16px)',
                }}
                styles={{ body: { padding: 20 } }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 12,
                    background: 'linear-gradient(135deg, #06b6d4, #6366f1)', color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 16, fontWeight: 700, flexShrink: 0,
                  }}>
                    {ma.name[0]}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)', marginBottom: 4 }}>{ma.name}</div>
                    <Space size={4}>
                      {ma.tags.map((t) => (
                        <Tag key={t} style={{ background: 'rgba(6,182,212,0.1)', color: '#06b6d4', border: 'none', fontSize: 10, padding: '0 6px' }}>
                          {t}
                        </Tag>
                      ))}
                    </Space>
                  </div>
                </div>

                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16, lineHeight: 1.5, minHeight: 36 }}>
                  {ma.description}
                </p>

                <Button
                  block
                  type="default"
                  icon={<CheckCircleOutlined />}
                  disabled
                >
                  暂停开发
                </Button>
              </Card>
            </Col>
          )
        })}
      </Row>
    </div>
  )
}
