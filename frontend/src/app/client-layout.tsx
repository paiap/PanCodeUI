'use client'

import { useEffect, useState } from 'react'
import { ConfigProvider, theme as antdTheme } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import Sidebar from '@/components/layout/Sidebar'
import TopBar from '@/components/layout/TopBar'
import { useAppStore } from '@/lib/stores'
import { darkTechTheme, lightTechTheme } from '@/lib/antd-theme'

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { theme, loadAgents, loadSkills, agentsLoaded, skillsLoaded } = useAppStore()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // 隐藏 loading
    const loader = document.getElementById('app-loader')
    if (loader) {
      loader.classList.add('fade-out')
      setTimeout(() => loader.remove(), 300)
    }
    // 初始加载 agents 和 skills
    loadAgents()
    loadSkills()
  }, [])

  // 将 data-theme 设置到 html 上，确保 CSS 变量全局生效
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    // loading 屏背景跟随主题
    const loader = document.getElementById('app-loader')
    if (loader) {
      loader.style.background = theme === 'dark' ? '#06060f' : '#f0f0ff'
    }
  }, [theme])

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        ...(theme === 'dark' ? darkTechTheme : lightTechTheme),
        algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
      }}
    >
      <div className="flex h-screen w-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
        <Sidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <TopBar />
          <main className="flex-1 overflow-y-auto p-6">
            {mounted ? children : null}
          </main>
        </div>
      </div>
    </ConfigProvider>
  )
}
