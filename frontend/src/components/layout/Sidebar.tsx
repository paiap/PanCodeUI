'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAppStore } from '@/lib/stores'
import { Button, Tag } from 'antd'
import {
  DashboardOutlined, RobotOutlined, ThunderboltOutlined, ShopOutlined,
  ApartmentOutlined, BookOutlined, HistoryOutlined, SettingOutlined,
  MenuFoldOutlined, MenuUnfoldOutlined, ExperimentOutlined, ApiOutlined,
} from '@ant-design/icons'

const navItems = [
  { href: '/', label: '仪表盘', icon: <DashboardOutlined /> },
  { href: '/agents', label: 'Agent 管理', icon: <RobotOutlined /> },
  { href: '/skills', label: 'Skills', icon: <ThunderboltOutlined /> },
  { href: '/market', label: 'Agent 市场', icon: <ShopOutlined /> },
  { href: '/mcp-tools', label: 'MCP 工具库', icon: <ApiOutlined /> },
  { href: '/workspaces', label: 'AI-Workflow', icon: <ApartmentOutlined /> },
  { href: '/knowledge', label: '知识库', icon: <BookOutlined /> },
  { href: '/memory', label: '记忆', icon: <HistoryOutlined /> },
  { href: '/settings', label: '设置', icon: <SettingOutlined /> },
]

export default function Sidebar() {
  const pathname = usePathname()
  const { sidebarCollapsed, toggleSidebar, activeWorkspace } = useAppStore()

  return (
    <aside style={{
      width: sidebarCollapsed ? 64 : 240,
      background: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-primary)',
      display: 'flex', flexDirection: 'column',
      height: '100vh', transition: 'width 0.2s ease',
      overflow: 'hidden', flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{
        display: 'flex', alignItems: 'center', height: 56, padding: '0 16px',
        borderBottom: '1px solid var(--border-primary)',
      }}>
        {!sidebarCollapsed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ExperimentOutlined style={{ fontSize: 20, color: 'var(--accent-primary)' }} />
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>PanCodeUI</span>
          </div>
        )}
        <Button
          type="text"
          icon={sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={toggleSidebar}
          style={{ marginLeft: 'auto', color: 'var(--text-secondary)', minWidth: 32, width: 32, height: 32 }}
        />
      </div>

      {/* 工作区指示器 */}
      {activeWorkspace && !sidebarCollapsed && (
        <div style={{ margin: '12px 12px 0', padding: '8px 12px', borderRadius: 8, background: 'var(--glow-primary)', border: '1px solid var(--border-active)' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>当前工作区</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeWorkspace.name}</div>
        </div>
      )}

      {/* 导航 */}
      <nav style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
            return (
              <Link key={item.href} href={item.href}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 12px', borderRadius: 8, fontSize: 13,
                  color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                  background: isActive ? 'var(--glow-primary)' : 'transparent',
                  borderLeft: isActive ? '3px solid var(--accent-primary)' : '3px solid transparent',
                  transition: 'all 0.15s ease', cursor: 'pointer',
                }}>
                  <span style={{ fontSize: 16, flexShrink: 0 }}>{item.icon}</span>
                  {!sidebarCollapsed && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>}
                </div>
              </Link>
            )
          })}
        </div>
      </nav>

      {/* 底部版本 */}
      {!sidebarCollapsed && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-primary)', fontSize: 11, color: 'var(--text-muted)' }}>
          v0.1.0 — Agent Platform
        </div>
      )}
    </aside>
  )
}
