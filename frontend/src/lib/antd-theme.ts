import type { ThemeConfig } from 'antd'

/**
 * Ant Design 暗色科技风主题配置
 */
export const darkTechTheme: ThemeConfig = {
  token: {
    colorPrimary: '#6366f1',
    colorBgContainer: 'rgba(15, 15, 35, 0.8)',
    colorBgElevated: '#0c0c1d',
    colorBgLayout: '#06060f',
    colorBgBase: '#06060f',
    colorText: '#e8eaff',
    colorTextSecondary: '#9898bb',
    colorTextTertiary: '#555577',
    colorTextQuaternary: '#444466',
    colorBorder: 'rgba(100, 120, 255, 0.15)',
    colorBorderSecondary: 'rgba(100, 120, 255, 0.1)',
    colorFill: 'rgba(30, 30, 60, 0.6)',
    colorFillSecondary: 'rgba(20, 20, 45, 0.5)',
    borderRadius: 10,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: 13,
    controlHeight: 36,
    boxShadow: '0 0 24px rgba(99, 102, 241, 0.12)',
    boxShadowSecondary: '0 0 40px rgba(99, 102, 241, 0.08)',
  },
  components: {
    Card: {
      colorBgContainer: 'rgba(15, 15, 35, 0.8)',
      colorBorderSecondary: 'rgba(100, 120, 255, 0.15)',
    },
    Button: {
      colorPrimary: '#6366f1',
      colorPrimaryHover: '#818cf8',
      algorithm: true,
    },
    Input: {
      colorBgContainer: 'rgba(20, 20, 45, 0.9)',
      colorBorder: 'rgba(100, 120, 255, 0.15)',
      activeBorderColor: '#6366f1',
      hoverBorderColor: 'rgba(100, 120, 255, 0.4)',
    },
    Tag: {
      defaultBg: 'rgba(99, 102, 241, 0.1)',
      defaultColor: '#9898bb',
    },
    Badge: {
      colorText: '#e8eaff',
    },
    Segmented: {
      colorBgContainer: 'rgba(30, 30, 60, 0.6)',
      colorBgElevated: 'rgba(15, 15, 35, 0.9)',
      colorText: '#9898bb',
    },
  },
  algorithm: undefined,
}

/**
 * Ant Design 亮色科技风主题配置
 */
export const lightTechTheme: ThemeConfig = {
  token: {
    colorPrimary: '#6366f1',
    colorBgContainer: 'rgba(255, 255, 255, 0.9)',
    colorBgElevated: '#ffffff',
    colorBgLayout: '#f0f0ff',
    colorBgBase: '#f0f0ff',
    colorText: '#1a1a2e',
    colorTextSecondary: '#555577',
    colorTextTertiary: '#888899',
    colorTextQuaternary: '#aaaacc',
    colorBorder: 'rgba(100, 100, 200, 0.15)',
    colorBorderSecondary: 'rgba(100, 100, 200, 0.1)',
    colorFill: 'rgba(200, 200, 230, 0.4)',
    colorFillSecondary: 'rgba(220, 220, 240, 0.3)',
    borderRadius: 10,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontSize: 13,
    controlHeight: 36,
    boxShadow: '0 2px 12px rgba(99, 102, 241, 0.06)',
    boxShadowSecondary: '0 4px 20px rgba(99, 102, 241, 0.04)',
  },
  components: {
    Card: {
      colorBgContainer: 'rgba(255, 255, 255, 0.9)',
      colorBorderSecondary: 'rgba(100, 100, 200, 0.15)',
    },
    Button: {
      colorPrimary: '#6366f1',
      colorPrimaryHover: '#818cf8',
      algorithm: true,
    },
    Input: {
      colorBgContainer: 'rgba(240, 240, 255, 0.9)',
      colorBorder: 'rgba(100, 100, 200, 0.15)',
      activeBorderColor: '#6366f1',
      hoverBorderColor: 'rgba(99, 102, 241, 0.4)',
    },
    Tag: {
      defaultBg: 'rgba(99, 102, 241, 0.06)',
      defaultColor: '#555577',
    },
    Badge: {
      colorText: '#1a1a2e',
    },
    Segmented: {
      colorBgContainer: 'rgba(220, 220, 240, 0.4)',
      colorBgElevated: 'rgba(255, 255, 255, 0.9)',
      colorText: '#555577',
    },
  },
  algorithm: undefined,
}
