'use client'

import { useAppStore } from '@/lib/stores'
import { Input, Button, Avatar, Tag } from 'antd'
import { SearchOutlined, BulbOutlined } from '@ant-design/icons'

export default function TopBar() {
  const { theme, toggleTheme, activeWorkspace } = useAppStore()

  return (
    <header style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      height: 56, padding: '0 24px',
      background: 'var(--bg-secondary)',
      borderBottom: '1px solid var(--border-primary)',
      flexShrink: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {activeWorkspace && (
          <Tag color="cyan" style={{ margin: 0, fontSize: 11 }}>{activeWorkspace.name}</Tag>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Input
          placeholder="搜索..."
          prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
          style={{ width: 200, height: 32, fontSize: 12 }}
          size="small"
        />
        <Button
          type="text"
          icon={<BulbOutlined />}
          onClick={toggleTheme}
          style={{ color: theme === 'dark' ? 'var(--accent-orange)' : 'var(--text-secondary)' }}
          title={`切换到${theme === 'dark' ? '亮色' : '暗色'}主题`}
        />
        <Avatar
          size={32}
          style={{
            background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
            fontSize: 12, fontWeight: 700, cursor: 'pointer',
          }}
        >
          潘
        </Avatar>
      </div>
    </header>
  )
}
