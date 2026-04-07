'use client'

import { useState, useEffect, useCallback } from 'react'
import { Input, Button, Modal, Spin, Breadcrumb, message } from 'antd'
import { FolderOpenOutlined, HomeOutlined, ArrowUpOutlined, ReloadOutlined } from '@ant-design/icons'

interface DirectoryPickerProps {
  value?: string
  onChange?: (path: string) => void
  placeholder?: string
}

interface DirItem {
  name: string
  path: string
  type: 'directory' | 'file'
}

export default function DirectoryPicker({ value, onChange, placeholder }: DirectoryPickerProps) {
  const [open, setOpen] = useState(false)
  const [currentPath, setCurrentPath] = useState('')
  const [items, setItems] = useState<DirItem[]>([])
  const [loading, setLoading] = useState(false)
  const [homeDir, setHomeDir] = useState('')
  const [selectedPath, setSelectedPath] = useState('')

  // 获取 home 目录
  useEffect(() => {
    if (open && !homeDir) {
      fetch('/api/fs?action=home')
        .then(r => r.json())
        .then(data => {
          setHomeDir(data.home || '/')
          setCurrentPath(data.home || '/')
        })
        .catch(() => {
          setHomeDir('/')
          setCurrentPath('/')
        })
    }
  }, [open, homeDir])

  // 浏览目录
  const browse = useCallback(async (dirPath: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/fs?action=browse&path=${encodeURIComponent(dirPath)}`)
      if (!res.ok) {
        message.error('无法访问该目录')
        setLoading(false)
        return
      }
      const data = await res.json()
      setCurrentPath(data.path)
      setItems((data.items || []).filter((i: DirItem) => i.type === 'directory'))
    } catch {
      message.error('浏览目录失败')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (open && currentPath) {
      browse(currentPath)
    }
  }, [open, currentPath !== '' && open]) // eslint-disable-line

  const handleOpen = () => {
    setSelectedPath(value || '')
    setOpen(true)
    if (value) {
      setCurrentPath(value)
    }
  }

  const handleSelect = () => {
    onChange?.(currentPath)
    setOpen(false)
    message.success('已选择目录')
  }

  const handleDirDoubleClick = (dirPath: string) => {
    browse(dirPath)
  }

  const handleGoUp = () => {
    const parent = currentPath.split(/[/\\]/).slice(0, -1).join('/') || '/'
    browse(parent)
  }

  // 面包屑路径段
  const pathSegments = currentPath.split(/[/\\]/).filter(Boolean)

  return (
    <>
      <Input
        value={value}
        readOnly
        placeholder={placeholder || '点击选择项目目录'}
        onClick={handleOpen}
        suffix={
          <Button type="text" size="small" icon={<FolderOpenOutlined />} onClick={handleOpen} />
        }
        style={{ cursor: 'pointer', fontFamily: 'monospace' }}
      />

      <Modal
        title="选择项目目录"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={handleSelect}
        okText="选择此目录"
        cancelText="取消"
        width={680}
        okButtonProps={{ disabled: !currentPath }}
      >
        {/* 面包屑 */}
        <Breadcrumb
          style={{ marginBottom: 12, padding: '8px 12px', background: 'var(--bg-hover)', borderRadius: 6 }}
          items={[
            { title: <HomeOutlined style={{ cursor: 'pointer' }} onClick={() => browse(homeDir || '/')} /> },
            ...pathSegments.map((seg, idx) => ({
              title: (
                <span
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    const partial = currentPath.split(/[/\\]/).filter(Boolean).slice(0, idx + 1).join('/')
                    browse('/' + partial)
                  }}
                >
                  {seg}
                </span>
              ),
            })),
          ]}
        />

        {/* 当前路径 */}
        <div style={{
          marginBottom: 12, padding: '6px 10px', background: 'var(--bg-card)',
          border: '1px solid var(--border-primary)', borderRadius: 6, fontFamily: 'monospace',
          fontSize: 12, color: 'var(--text-secondary)',
        }}>
          {currentPath}
        </div>

        {/* 工具栏 */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <Button size="small" icon={<ArrowUpOutlined />} onClick={handleGoUp}>上级</Button>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => browse(currentPath)}>刷新</Button>
        </div>

        {/* 目录列表 */}
        <div style={{
          height: 320, overflowY: 'auto', border: '1px solid var(--border-primary)',
          borderRadius: 6, padding: 4,
        }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <Spin />
            </div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
              没有子目录
            </div>
          ) : (
            items.map(item => (
              <div
                key={item.path}
                onDoubleClick={() => handleDirDoubleClick(item.path)}
                onClick={() => setSelectedPath(item.path)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '8px 10px', borderRadius: 6, cursor: 'pointer',
                  background: selectedPath === item.path ? 'rgba(99,102,241,0.1)' : 'transparent',
                  borderLeft: selectedPath === item.path ? '3px solid #6366f1' : '3px solid transparent',
                  transition: 'all 0.1s',
                }}
                onMouseEnter={e => {
                  if (selectedPath !== item.path) {
                    (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'
                  }
                }}
                onMouseLeave={e => {
                  if (selectedPath !== item.path) {
                    (e.currentTarget as HTMLElement).style.background = 'transparent'
                  }
                }}
              >
                <FolderOpenOutlined style={{ color: '#f59e0b', fontSize: 16 }} />
                <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{item.name}</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}>双击进入</span>
              </div>
            ))
          )}
        </div>
      </Modal>
    </>
  )
}
