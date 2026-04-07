---
name: test-impact-analyzer
description: 测试影响分析器 - 分析变更影响的测试范围，执行相关测试，生成测试报告
category: general
source: claude
version: 0.1.0
tools: []
triggerKeywords: []
createdAt: '2026-04-07'
---

# Test Impact Analyzer

分析变更影响的测试范围，执行相关测试，生成测试报告。

## 职责

- 根据变更文件推断关联测试
- 执行受影响的测试用例
- 收集测试结果和覆盖率
- 识别回归问题
- 生成测试报告

## 输入参数

```yaml
inputs:
  changed_files: []             # 变更文件列表（来自 git-diff-extractor）

  test_config:
    framework: "auto"           # auto | vitest | jest | mocha | karma
    coverage: true              # 是否收集覆盖率
    watch: false                # 是否监听模式
    parallel: true              # 是否并行执行
    timeout: 30000              # 单个测试超时时间（毫秒）

  fail_threshold:
    coverage: 80                # 覆盖率阈值（%）
    pass_rate: 100              # 通过率阈值（%）

  e2e_config:
    enabled: false              # 是否执行 E2E 测试
    framework: "playwright"     # playwright | cypress | puppeteer
```

## 测试框架检测

### 自动检测逻辑

```bash
# 检测 Vitest
ls vitest.config.ts vite.config.ts
grep -r "vitest" package.json

# 检测 Jest
ls jest.config.js jest.config.ts
grep -r "jest" package.json

# 检测 Mocha
ls .mocharc.js .mocharc.json
grep -r "mocha" package.json

# 检测 Playwright (E2E)
ls playwright.config.ts
grep -r "@playwright/test" package.json

# 检测 Cypress (E2E)
ls cypress.config.ts
grep -r "cypress" package.json
```

### 框架配置映射

| 框架 | 配置文件 | 命令 |
|-----|---------|------|
| Vitest | vitest.config.ts | `vitest run` |
| Jest | jest.config.js | `jest --passWithNoTests` |
| Mocha | .mocharc.js | `mocha` |
| Playwright | playwright.config.ts | `playwright test` |
| Cypress | cypress.config.ts | `cypress run` |

## 测试文件映射

### 映射规则

根据变更文件路径推断关联的测试文件：

```yaml
# 组件文件 -> 测试文件
src/components/UserList.tsx
  -> src/components/UserList.test.tsx
  -> src/components/UserList.spec.tsx
  -> src/components/__tests__/UserList.tsx

# Hook 文件 -> 测试文件
src/hooks/useUser.ts
  -> src/hooks/useUser.test.ts
  -> src/hooks/__tests__/useUser.ts

# Service 文件 -> 测试文件
src/services/userService.ts
  -> src/services/userService.test.ts
  -> src/__tests__/services/userService.ts

# 工具函数 -> 测试文件
src/utils/format.ts
  -> src/utils/format.test.ts
  -> src/utils/__tests__/format.ts
```

### 搜索模式

```bash
# 搜索关联测试文件
find . -name "{filename}.test.{ext}" -o -name "{filename}.spec.{ext}"
find . -path "*/__tests__/{filename}.{ext}"
```

## 执行流程

### 步骤 1: 检测测试框架

```bash
# 自动检测
detect_test_framework() {
  if [ -f "vitest.config.ts" ] || grep -q "vitest" package.json; then
    echo "vitest"
  elif [ -f "jest.config.js" ] || grep -q "jest" package.json; then
    echo "jest"
  elif [ -f ".mocharc.js" ]; then
    echo "mocha"
  else
    echo "unknown"
  fi
}
```

### 步骤 2: 识别关联测试

```bash
# 对于每个变更文件，查找关联测试
for file in changed_files; do
  filename=$(basename "$file" .tsx)
  dirname=$(dirname "$file")

  # 搜索同目录测试
  find "$dirname" -name "${filename}.test.*" -o -name "${filename}.spec.*"

  # 搜索 __tests__ 目录
  find "$dirname/__tests__" -name "${filename}.*" 2>/dev/null

  # 搜索全局测试目录
  find "tests" -name "${filename}.*" 2>/dev/null
  find "test" -name "${filename}.*" 2>/dev/null
done
```

### 步骤 3: 执行单元测试

#### Vitest
```bash
vitest run {test_files} --coverage --reporter=json --outputFile=test-results.json
```

#### Jest
```bash
jest {test_files} --coverage --json --outputFile=test-results.json --passWithNoTests
```

#### Mocha
```bash
mocha {test_files} --reporter json > test-results.json
```

### 步骤 4: 执行 E2E 测试（可选）

```bash
# Playwright
playwright test --grep "{feature}" --reporter=json --output=test-results.json

# Cypress
cypress run --spec "{spec_pattern}" --reporter json
```

### 步骤 5: 解析测试结果

解析测试输出，提取：
- 通过/失败/跳过的测试数量
- 失败测试的详细信息
- 代码覆盖率数据

### 步骤 6: 生成报告

汇总所有结果，生成最终报告。

## 输出格式

```json
{
  "meta": {
    "executed_at": "2026-03-03T15:30:00Z",
    "framework": "vitest",
    "changed_files_count": 5,
    "affected_tests_count": 12
  },
  "test_results": {
    "total": 25,
    "passed": 23,
    "failed": 2,
    "skipped": 0,
    "duration_ms": 3500,
    "pass_rate": 92.0,
    "status": "failed",
    "suites": [
      {
        "name": "src/components/UserList.test.tsx",
        "file": "src/components/UserList.test.tsx",
        "passed": 4,
        "failed": 1,
        "tests": [
          {
            "name": "should render user list",
            "status": "failed",
            "duration_ms": 150,
            "error": {
              "message": "TypeError: Cannot read properties of undefined (reading 'map')",
              "stack": "at UserList.tsx:45:12\n    at renderWithHooks"
            }
          },
          {
            "name": "should handle empty list",
            "status": "passed",
            "duration_ms": 50
          }
        ]
      }
    ],
    "failures": [
      {
        "test_file": "src/components/UserList.test.tsx",
        "test_name": "should render user list",
        "error_message": "TypeError: Cannot read properties of undefined (reading 'map')",
        "stack_trace": "at UserList.tsx:45:12",
        "related_source": "src/components/UserList.tsx:45"
      }
    ]
  },
  "coverage": {
    "lines": {
      "total": 500,
      "covered": 425,
      "percentage": 85.0
    },
    "branches": {
      "total": 100,
      "covered": 72,
      "percentage": 72.0
    },
    "functions": {
      "total": 50,
      "covered": 45,
      "percentage": 90.0
    },
    "statements": {
      "total": 520,
      "covered": 442,
      "percentage": 85.0
    },
    "threshold_met": true
  },
  "affected_tests": [
    "src/components/UserList.test.tsx",
    "src/hooks/useUser.test.ts",
    "src/services/userService.test.ts"
  ],
  "e2e_results": {
    "enabled": false,
    "results": null
  },
  "recommendations": [
    {
      "priority": "HIGH",
      "action": "修复失败的测试: should render user list",
      "location": "src/components/UserList.test.tsx",
      "related_source": "src/components/UserList.tsx:45"
    }
  ]
}
```

## 错误处理

### 测试框架未检测到
```json
{
  "error": "TEST_FRAMEWORK_NOT_FOUND",
  "message": "未检测到测试框架",
  "suggestion": "请安装 Vitest 或 Jest: npm install -D vitest",
  "fallback": "将跳过测试验证阶段"
}
```

### 测试执行超时
```json
{
  "error": "TEST_TIMEOUT",
  "message": "测试执行超时（>30s）",
  "suggestion": "部分测试可能存在死循环或异步问题"
}
```

### 无关联测试
```json
{
  "status": "NO_TESTS",
  "message": "未找到关联的测试文件",
  "affected_tests": [],
  "suggestion": "建议为变更的文件添加测试"
}
```

## 失败测试分析

### 错误类型识别

| 错误模式 | 可能原因 | 建议 |
|---------|---------|------|
| `Cannot read properties of undefined` | 空值访问 | 添加可选链或空值检查 |
| `Cannot read properties of null` | null 访问 | 添加 null 检查 |
| `is not a function` | 类型错误 | 检查导入和类型定义 |
| `Expected` vs `Received` | 断言失败 | 检查业务逻辑 |
| `Timeout` | 异步超时 | 检查异步操作 |
| `Network Error` | 网络问题 | Mock API 请求 |

### 关联源码定位

```bash
# 从测试堆栈中提取源码位置
grep -E "at .+\.(tsx?):\d+:\d+" stack_trace

# 示例输出
at UserList.tsx:45:12
at renderWithHooks (react-dom.development.js:14985:19)
```

## 与回归测试集成

### 复用 ln-502-regression-checker

```yaml
# 可以并行调用 ln-502-regression-checker 执行完整测试套件
parallel_stages:
  - name: affected-tests
    skill: test-impact-analyzer
    output: affectedTestReport

  - name: full-regression
    skill: ln-502-regression-checker
    output: regressionReport
```

## 使用示例

### 基础用法
```bash
# 作为独立 Skill 使用
/test-impact-analyzer

# 指定测试框架
/test-impact-analyzer --framework vitest
```

### 在 code-guard 中使用
```yaml
stages:
  - name: test-verification
    skill: test-impact-analyzer
    input:
      changed_files: "${changeManifest.changed_files}"
      test_config:
        framework: auto
        coverage: true
    output: testReport
    skip_if: "${args.skip_test}"
```

## 配置建议

### vitest.config.ts
```typescript
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      threshold: {
        lines: 80,
        branches: 70,
        functions: 80,
        statements: 80
      }
    },
    reporter: ['verbose', 'json'],
    outputFile: 'test-results.json'
  }
})
```

### jest.config.js
```javascript
module.exports = {
  collectCoverage: true,
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  reporters: ['default', 'json']
};
```

---

## 依赖图分析 (v1.1.0 增强)

### 概述

传统的文件名映射无法检测间接依赖。v1.1.0 新增依赖图分析，精确识别变更影响范围。

### 依赖图构建

```typescript
interface DependencyNode {
  path: string;           // 文件路径
  imports: string[];      // 导入的模块
  importedBy: string[];   // 被哪些文件导入
  testFiles: string[];    // 直接关联的测试文件
}

interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: { from: string; to: string }[];
}
```

### 构建方法

#### 方法 1: 使用 dependency-cruiser

```bash
# 安装
npm install -D dependency-cruiser

# 生成依赖图
depcruise src --include-only "^src" --output-type json > dependency-graph.json
```

#### 方法 2: 使用 madge

```bash
# 安装
npm install -g madge

# 生成依赖树
madge --json src/ > dependency-tree.json

# 检测循环依赖
madge --circular src/
```

#### 方法 3: 静态分析导入语句

```typescript
/**
 * 解析 TypeScript/JavaScript 文件中的导入语句
 */
function parseImports(filePath: string): string[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const imports: string[] = [];

  // 匹配各种导入模式
  const patterns = [
    // import x from 'y'
    /import\s+(?:\w+|\{[^}]+\}|\*\s+as\s+\w+)\s+from\s+['"]([^'"]+)['"]/g,
    // import 'y'
    /import\s+['"]([^'"]+)['"]/g,
    // require('y')
    /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    // export { x } from 'y'
    /export\s+(?:\w+|\{[^}]+\}|\*)\s+from\s+['"]([^'"]+)['"]/g,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      imports.push(match[1]);
    }
  }

  return imports.map(imp => resolveImportPath(imp, filePath));
}

/**
 * 解析导入路径为绝对路径
 */
function resolveImportPath(importPath: string, fromFile: string): string {
  // 跳过 node_modules
  if (!importPath.startsWith('.') && !importPath.startsWith('/')) {
    return `node_modules:${importPath}`;
  }

  const dir = path.dirname(fromFile);
  const resolved = path.resolve(dir, importPath);

  // 添加扩展名
  const extensions = ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];
  for (const ext of extensions) {
    const fullPath = resolved + ext;
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }

  return resolved;
}
```

### 影响范围分析

```typescript
interface ImpactAnalysis {
  directlyChanged: string[];      // 直接变更的文件
  indirectlyAffected: string[];   // 间接影响的文件
  affectedTests: string[];        // 需要执行的测试
  priority: 'high' | 'medium' | 'low';  // 执行优先级
}

/**
 * 分析变更影响范围
 */
function analyzeImpact(
  changedFiles: string[],
  graph: DependencyGraph
): ImpactAnalysis {
  const directlyChanged = changedFiles;
  const indirectlyAffected = new Set<string>();
  const affectedTests = new Set<string>();

  // BFS 遍历依赖图，找到所有受影响的文件
  function findAffected(file: string, visited: Set<string>) {
    if (visited.has(file)) return;
    visited.add(file);

    const node = graph.nodes.get(file);
    if (!node) return;

    // 找到依赖此文件的所有文件
    for (const importer of node.importedBy) {
      indirectlyAffected.add(importer);
      findAffected(importer, visited);
    }

    // 收集关联的测试文件
    for (const testFile of node.testFiles) {
      affectedTests.add(testFile);
    }
  }

  for (const file of changedFiles) {
    findAffected(file, new Set());
  }

  // 为间接影响的文件也收集测试
  for (const file of indirectlyAffected) {
    const node = graph.nodes.get(file);
    if (node) {
      for (const testFile of node.testFiles) {
        affectedTests.add(testFile);
      }
    }
  }

  return {
    directlyChanged,
    indirectlyAffected: Array.from(indirectlyAffected),
    affectedTests: Array.from(affectedTests),
    priority: indirectlyAffected.size > 5 ? 'high' :
              indirectlyAffected.size > 2 ? 'medium' : 'low'
  };
}
```

### 测试优先级排序

```typescript
/**
 * 对测试进行优先级排序
 */
function prioritizeTests(
  tests: string[],
  impactAnalysis: ImpactAnalysis
): string[][] {
  const tiers: string[][] = [[], [], []];

  for (const test of tests) {
    // 第一优先级：直接变更文件的测试
    if (impactAnalysis.directlyChanged.some(f =>
      test.includes(path.basename(f, path.extname(f)))
    )) {
      tiers[0].push(test);
    }
    // 第二优先级：核心模块测试
    else if (test.includes('core') || test.includes('service')) {
      tiers[1].push(test);
    }
    // 第三优先级：其他测试
    else {
      tiers[2].push(test);
    }
  }

  return tiers;
}
```

### 配置示例

```yaml
# .codeguard.yml
test:
  dependency_analysis:
    enabled: true
    tools:
      - dependency-cruiser  # 优先
      - madge               # 备选

    # 依赖图缓存
    cache:
      enabled: true
      ttl: 86400  # 1 天

    # 忽略的依赖路径
    exclude_patterns:
      - "node_modules/**"
      - "**/*.d.ts"
      - "**/types/**"
```

---
**版本:** 1.1.0
**最后更新:** 2026-03-04
