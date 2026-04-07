import { NextResponse } from 'next/server'
import { listProviders, writeProviders, ProviderConfig } from '@/lib/data-path'

// GET — 获取所有供应商（API Key 脱敏）
export async function GET() {
  try {
    const providers = listProviders()
    // 脱敏：只返回 apiKey 的前4位和后4位
    const masked = providers.map((p: ProviderConfig) => ({
      ...p,
      apiKey: p.apiKey
        ? p.apiKey.slice(0, 4) + '****' + p.apiKey.slice(-4)
        : '',
    }))
    return NextResponse.json({ providers: masked })
  } catch (error) {
    return NextResponse.json({ error: '读取供应商配置失败' }, { status: 500 })
  }
}

// POST — 新增供应商
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { name, baseUrl, apiKey } = body
    if (!name || !baseUrl) {
      return NextResponse.json({ error: '名称和 Base URL 必填' }, { status: 400 })
    }

    const providers = listProviders()
    const isFirst = providers.length === 0
    const newProvider: ProviderConfig = {
      id: `provider-${Date.now()}`,
      name,
      baseUrl,
      apiKey: apiKey || '',
      isDefault: isFirst,
      createdAt: new Date().toISOString().split('T')[0],
    }
    providers.push(newProvider)
    writeProviders(providers)

    return NextResponse.json({ provider: { ...newProvider, apiKey: newProvider.apiKey ? newProvider.apiKey.slice(0, 4) + '****' + newProvider.apiKey.slice(-4) : '' } })
  } catch (error) {
    return NextResponse.json({ error: '添加供应商失败' }, { status: 500 })
  }
}

// PUT — 更新供应商
export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const { id, name, baseUrl, apiKey, setDefault } = body
    if (!id) {
      return NextResponse.json({ error: '缺少 ID' }, { status: 400 })
    }

    const providers = listProviders()
    const idx = providers.findIndex((p: ProviderConfig) => p.id === id)
    if (idx === -1) {
      return NextResponse.json({ error: '供应商不存在' }, { status: 404 })
    }

    if (name !== undefined) providers[idx].name = name
    if (baseUrl !== undefined) providers[idx].baseUrl = baseUrl
    if (apiKey !== undefined) providers[idx].apiKey = apiKey

    // 设置默认
    if (setDefault) {
      providers.forEach((p: ProviderConfig) => { p.isDefault = p.id === id })
    }

    writeProviders(providers)
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: '更新供应商失败' }, { status: 500 })
  }
}

// DELETE — 删除供应商
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: '缺少 ID' }, { status: 400 })
    }

    let providers = listProviders()
    providers = providers.filter((p: ProviderConfig) => p.id !== id)
    // 如果删除的是默认的，自动设置第一个为默认
    if (providers.length > 0 && !providers.some((p: ProviderConfig) => p.isDefault)) {
      providers[0].isDefault = true
    }
    writeProviders(providers)

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: '删除供应商失败' }, { status: 500 })
  }
}
