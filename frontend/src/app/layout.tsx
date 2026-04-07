import type { Metadata } from 'next'
import './globals.css'
import ClientLayout from './client-layout'

export const metadata: Metadata = {
  title: 'PanCodeUI - Agent 应用平台',
  description: 'AI Agent 应用开发和协作平台',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        {/* 内联 loading 样式，防止 FOUC */}
        <style dangerouslySetInnerHTML={{ __html: `
          #app-loader {
            position: fixed; inset: 0; z-index: 9999;
            display: flex; align-items: center; justify-content: center;
            background: #06060f;
            transition: opacity 0.3s ease;
          }
          #app-loader.fade-out { opacity: 0; pointer-events: none; }
          .loader-spinner {
            width: 36px; height: 36px; border-radius: 50%;
            border: 3px solid rgba(99,102,241,0.15);
            border-top-color: #6366f1;
            animation: loader-spin 0.8s linear infinite;
          }
          @keyframes loader-spin { to { transform: rotate(360deg); } }
        ` }} />
        <div id="app-loader">
          <div className="loader-spinner" />
        </div>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  )
}
