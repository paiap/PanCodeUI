# 缓存策略

本文档定义 Code Guard 的缓存机制，提升重复执行效率。

---

## 一、缓存概述

### 1.1 缓存目标

- 减少重复的 Git diff 计算
- 缓存静态分析结果（相同文件内容时复用）
- 缓存依赖分析结果

### 1.2 缓存原则

1. **内容寻址**: 基于文件内容 hash 而非时间戳
2. **自动失效**: Git HEAD 变化时自动失效
3. **可控大小**: 限制缓存总大小，LRU 淘汰
4. **安全隔离**: 缓存文件仅所有者可读写

---

## 二、缓存目录结构

```
.codeguard/
├── cache/
│   ├── git-diff/
│   │   └── {base_hash}_{target_hash}.json
│   ├── static-analysis/
│   │   └── {file_hash}.json
│   ├── dependency-graph/
│   │   └── {project_hash}.json
│   └── metadata.json
└── config.local.yml
```

---

## 三、缓存配置

```yaml
# .codeguard.yml
cache:
  enabled: true
  directory: ".codeguard/cache"
  ttl: 3600  # 秒，默认 1 小时
  max_size: 100  # MB

  # 缓存策略
  strategy: "content-hash"  # content-hash | timestamp

  # 自动清理
  auto_cleanup: true
  cleanup_interval: 86400  # 秒，每天清理一次
```

---

## 四、Git Diff 缓存

### 4.1 缓存键计算

```typescript
interface GitDiffCacheKey {
  baseCommit: string;    // Git commit hash
  targetCommit: string;  // Git commit hash
  includePatterns: string[];  // Hash of patterns
  excludePatterns: string[];  // Hash of patterns
}

function computeCacheKey(key: GitDiffCacheKey): string {
  const content = JSON.stringify({
    base: key.baseCommit,
    target: key.targetCommit,
    include: key.includePatterns.sort(),
    exclude: key.excludePatterns.sort()
  });
  return crypto.createHash('sha256').update(content).digest('hex').substring(0, 16);
}
```

### 4.2 缓存读取

```typescript
async function getCachedGitDiff(key: GitDiffCacheKey): Promise<ChangeManifest | null> {
  const cacheKey = computeCacheKey(key);
  const cachePath = `.codeguard/cache/git-diff/${key.baseCommit}_${key.targetCommit}.json`;

  if (!fs.existsSync(cachePath)) {
    return null;
  }

  const cached = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));

  // 检查 TTL
  const age = Date.now() - cached.meta.timestamp;
  if (age > config.cache.ttl * 1000) {
    fs.unlinkSync(cachePath);  // 删除过期缓存
    return null;
  }

  console.log(`📦 使用缓存: git-diff (${cacheKey})`);
  return cached.data;
}
```

### 4.3 缓存写入

```typescript
async function setCachedGitDiff(
  key: GitDiffCacheKey,
  data: ChangeManifest
): Promise<void> {
  const cachePath = `.codeguard/cache/git-diff/${key.baseCommit}_${key.targetCommit}.json`;

  // 确保目录存在
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });

  const cacheData = {
    meta: {
      timestamp: Date.now(),
      version: '1.1.0',
      key: computeCacheKey(key)
    },
    data
  };

  fs.writeFileSync(cachePath, JSON.stringify(cacheData, null, 2));

  // 设置权限：仅所有者可读写
  fs.chmodSync(cachePath, 0o600);
}
```

---

## 五、静态分析缓存

### 5.1 文件内容 Hash

```typescript
function computeFileHash(filePath: string): string {
  const content = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(content).digest('hex').substring(0, 16);
}

interface StaticAnalysisCache {
  fileHash: string;
  filePath: string;
  timestamp: number;
  issues: Issue[];
}
```

### 5.2 增量分析

```typescript
async function incrementalStaticAnalysis(
  changedFiles: ChangedFile[]
): Promise<StaticReport> {
  const results: Issue[] = [];

  for (const file of changedFiles) {
    const fileHash = computeFileHash(file.path);
    const cachePath = `.codeguard/cache/static-analysis/${fileHash}.json`;

    // 尝试读取缓存
    if (fs.existsSync(cachePath)) {
      const cached: StaticAnalysisCache = JSON.parse(
        fs.readFileSync(cachePath, 'utf-8')
      );

      if (cached.fileHash === fileHash) {
        console.log(`📦 缓存命中: ${file.path}`);
        results.push(...cached.issues);
        continue;
      }
    }

    // 执行分析
    const issues = await analyzeFile(file.path);
    results.push(...issues);

    // 写入缓存
    const cacheData: StaticAnalysisCache = {
      fileHash,
      filePath: file.path,
      timestamp: Date.now(),
      issues
    };
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(cacheData, null, 2));
    fs.chmodSync(cachePath, 0o600);
  }

  return { issues: results };
}
```

---

## 六、缓存失效策略

### 6.1 自动失效条件

| 条件 | 失效范围 |
|-----|---------|
| Git HEAD 变化 | 所有 git-diff 缓存 |
| 文件内容变化 | 对应文件的静态分析缓存 |
| 配置文件变化 | 所有缓存 |
| TTL 过期 | 对应缓存项 |

### 6.2 手动清理

```bash
# 清理所有缓存
rm -rf .codeguard/cache/

# 清理过期缓存（超过 TTL）
/code-guard --clean-cache

# 仅清理静态分析缓存
rm -rf .codeguard/cache/static-analysis/
```

---

## 七、缓存大小管理

### 7.1 LRU 淘汰

```typescript
interface CacheMetadata {
  totalSize: number;  // bytes
  entries: {
    path: string;
    size: number;
    lastAccess: number;
  }[];
}

async function enforceCacheLimit(maxSizeMB: number): Promise<void> {
  const metadataPath = '.codeguard/cache/metadata.json';
  const maxSize = maxSizeMB * 1024 * 1024;

  let metadata: CacheMetadata;
  if (fs.existsSync(metadataPath)) {
    metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
  } else {
    return;
  }

  if (metadata.totalSize <= maxSize) {
    return;
  }

  // 按最后访问时间排序（最久未访问的优先删除）
  const sorted = metadata.entries.sort((a, b) => a.lastAccess - b.lastAccess);

  let freedSize = 0;
  const targetFree = metadata.totalSize - maxSize + (10 * 1024 * 1024); // 多清理 10MB

  for (const entry of sorted) {
    if (freedSize >= targetFree) break;

    if (fs.existsSync(entry.path)) {
      fs.unlinkSync(entry.path);
      freedSize += entry.size;
      console.log(`🗑️  清理缓存: ${entry.path}`);
    }
  }

  // 更新元数据
  metadata.totalSize -= freedSize;
  metadata.entries = metadata.entries.filter(e =>
    fs.existsSync(e.path)
  );
  fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
}
```

---

## 八、缓存预热

### 8.1 预热命令

```bash
# 预热缓存：预先分析所有源文件
/code-guard --warmup
```

### 8.2 预热实现

```typescript
async function warmupCache(): Promise<void> {
  console.log('🔥 预热缓存...');

  // 获取所有源文件
  const files = await glob('src/**/*.{ts,tsx}');

  for (const file of files) {
    const fileHash = computeFileHash(file);
    const cachePath = `.codeguard/cache/static-analysis/${fileHash}.json`;

    if (!fs.existsSync(cachePath)) {
      const issues = await analyzeFile(file);
      // 写入缓存...
      console.log(`🔥 预热: ${file}`);
    }
  }

  console.log('✅ 缓存预热完成');
}
```

---

## 九、缓存统计

```typescript
interface CacheStats {
  hitRate: number;      // 命中率
  totalHits: number;    // 总命中次数
  totalMisses: number;  // 总未命中次数
  totalSize: number;    // 总大小 (bytes)
  entryCount: number;   // 缓存项数量
}

function reportCacheStats(stats: CacheStats): void {
  console.log(`
📊 缓存统计:
   命中率: ${(stats.hitRate * 100).toFixed(1)}%
   命中: ${stats.totalHits} | 未命中: ${stats.totalMisses}
   大小: ${(stats.totalSize / 1024 / 1024).toFixed(2)} MB
   项目: ${stats.entryCount}
  `);
}
```

---

## 十、最佳实践

1. **首次运行后预热**: 在 CI 环境中首次运行后预热缓存
2. **合理设置 TTL**: 根据项目活跃度调整 TTL
3. **定期清理**: 配置自动清理避免缓存无限增长
4. **监控命中率**: 低命中率时考虑调整缓存策略

---

**版本:** 1.1.0
**最后更新:** 2026-03-04
