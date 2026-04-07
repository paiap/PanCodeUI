import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        dark: {
          primary: '#06060f',
          secondary: '#0c0c1d',
          card: 'rgba(15, 15, 35, 0.8)',
        },
        neon: {
          blue: '#6366f1',
          purple: '#8b5cf6',
          cyan: '#06b6d4',
          green: '#10b981',
          orange: '#f59e0b',
        },
      },
    },
  },
  plugins: [],
}
export default config
