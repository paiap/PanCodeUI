/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  
  // 环境变量（开发时可以覆盖）
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME || 'PanCodeUI',
  },
  
  // 别名（如果需要）
  async redirects() {
    return [
      {
        source: '/',
        destination: '/workflows',
      },
    ]
  },
}

module.exports = nextConfig
