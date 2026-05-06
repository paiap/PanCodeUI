# 严重程度矩阵

定义不同问题类型的严重程度和决策逻辑。

---

## 一、严重程度级别

### 1.1 级别定义

| 级别 | 图标 | 含义 | 阻塞行为 |
|-----|------|------|---------|
| CRITICAL | 🔴 | 严重错误，可能导致运行时崩溃或安全漏洞 | 立即阻塞 |
| HIGH | 🟠 | 高危问题，可能导致功能异常 | 达到阈值阻塞 |
| MEDIUM | 🟡 | 中等问题，影响代码质量 | 警告提示 |
| LOW | 🟢 | 低优先级，建议改进 | 仅提示 |

### 1.2 级别评分

```typescript
// 严重程度权重 (v1.1.0 优化)
const SEVERITY_WEIGHTS = {
  CRITICAL: 25,  // 提高权重，  HIGH: 10,
  MEDIUM: 3,
  LOW: 1
};

/**
 * 计算健康分数 (v1.1.0 优化版)
 * 使用指数衰减， * 确保分数分布更合理:
 * - 0 个问题: 100 分
 * - 1 个 CRITICAL: ~61 分
 * - 2 个 CRITICAL: ~37 分
 * - 5 个 HIGH: ~61 分
 * - 10 个 HIGH: ~37 分
 */
function calculateHealthScore(issues: Issue[]): number {
  if (issues.length === 0) return 100;

  const totalPenalty = issues.reduce((sum, issue) => {
    return sum + SEVERITY_WEIGHTS[issue.severity];
  }, 0);

  // 使用指数衰减: score = 100 * e^(-penalty / 50)
  // 这比线性扣分更合理:
  // - 小量问题: 分数下降较慢，给用户改进空间
  // - 大量问题: 分数下降更快，明确需要重大改进
  const healthScore = Math.round(100 * Math.exp(-totalPenalty / 50));

  return Math.max(0, healthScore);
}

/**
 * 健康分数等级
 */
function getHealthGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= 90) return 'A';  // 优秀
  if (score >= 70) return 'B';  // 良好
  if (score >= 50) return 'C';  // 一般
  if (score >= 30) return 'D';  // 较差
  return 'F';                     // 需要改进
}
```

---

## 二、问题类型与严重程度映射

### 2.1 静态分析问题

| 问题类型 | 默认级别 | 可配置 | 说明 |
|---------|---------|--------|------|
| TypeScript 编译错误 | CRITICAL | 否 | 无法编译 |
| TypeScript 类型错误 | HIGH | 是 | 运行时风险 |
| ESLint 错误 | HIGH | 是 | 代码规范 |
| ESLint 警告 | MEDIUM | 是 | 代码风格 |
| 未使用导入 | MEDIUM | 是 | 代码整洁 |
| 循环依赖 | HIGH | 是 | 架构风险 |

### 2.2 语义审查问题

| 问题类型 | 默认级别 | 可配置 | 说明 |
|---------|---------|--------|------|
| 空值访问 | HIGH | 是 | 运行时崩溃风险 |
| 条件判断错误 | HIGH | 是 | 逻辑错误 |
| 循环边界错误 | HIGH | 是 | 数组越界风险 |
| Hook 依赖缺失 | CRITICAL | 否 | React 规则违反 |
| 状态直接修改 | HIGH | 是 | React 规则违反 |
| Promise 无 catch | MEDIUM | 是 | 异常未处理 |
| XSS 风险 | CRITICAL | 否 | 安全漏洞 |
| 硬编码密钥 | CRITICAL | 否 | 安全风险 |

### 2.3 测试问题

| 问题类型 | 默认级别 | 可配置 | 说明 |
|---------|---------|--------|------|
| 测试失败 | HIGH | 是 | 功能回归 |
| 测试超时 | MEDIUM | 是 | 性能问题 |
| 覆盖率不足 | MEDIUM | 是 | 测试质量 |
| 无关联测试 | LOW | 是 | 测试覆盖 |

---

## 三、决策矩阵

### 3.1 COMMIT 决策逻辑

```typescript
interface DecisionResult {
  decision: 'YES' | 'NO' | 'WARN';
  reason: string;
  blockingIssues: Issue[];
}

function makeDecision(report: AnalysisReport): DecisionResult {
  const { critical, high, medium, low } = report.summary;

  // 1. CRITICAL 问题：立即阻塞
  if (critical > 0) {
    return {
      decision: 'NO',
      reason: `发现 ${critical} 个严重问题，必须修复后才能提交`,
      blockingIssues: report.issues.filter(i => i.severity === 'CRITICAL')
    };
  }

  // 2. HIGH 问题：达到阈值阻塞
  if (high >= 3) {
    return {
      decision: 'NO',
      reason: `发现 ${high} 个高危问题，建议修复后再提交`,
      blockingIssues: report.issues.filter(i => i.severity === 'HIGH')
    };
  }

  // 3. HIGH 问题：少量警告
  if (high >= 1) {
    return {
      decision: 'WARN',
      reason: `发现 ${high} 个高危问题，建议修复`,
      blockingIssues: []
    };
  }

  // 4. MEDIUM 问题：大量警告
  if (medium >= 5) {
    return {
      decision: 'WARN',
      reason: `发现 ${medium} 个中等问题，建议后续修复`,
      blockingIssues: []
    };
  }

  // 5. 通过
  return {
    decision: 'YES',
    reason: '检查通过，可以提交',
    blockingIssues: []
  };
}
```

### 3.2 决策矩阵表

| CRITICAL | HIGH | MEDIUM | LOW | 决策 | 说明 |
|----------|------|--------|-----|------|------|
| >0 | 任意 | 任意 | 任意 | ❌ NO | 严重问题必须修复 |
| 0 | ≥3 | 任意 | 任意 | ❌ NO | 高危问题过多 |
| 0 | 1-2 | 任意 | 任意 | ⚠️ WARN | 有高危问题 |
| 0 | 0 | ≥5 | 任意 | ⚠️ WARN | 中等问题过多 |
| 0 | 0 | 1-4 | 任意 | ✅ YES | 检查通过 |
| 0 | 0 | 0 | 任意 | ✅ YES | 检查通过 |

---

## 四、特殊情况处理

### 4.1 --report-only 模式

```typescript
// 报告模式：始终返回 YES，仅作参考
if (reportOnly) {
  return {
    decision: 'YES',
    reason: '报告模式：请参考以下问题进行修复',
    blockingIssues: []  // 不阻塞
  };
}
```

### 4.2 --skip-test 模式

```typescript
// 跳过测试：不执行测试相关决策
if (skipTest) {
  decisionMatrix.excludeTestResults = true;
  // 不考虑测试失败和覆盖率
}
```

### 4.3 新文件检查

```typescript
// 新文件：降低阈值（鼓励为新代码添加测试）
if (file.change_type === 'added') {
  // 新文件无测试时，提升警告级别
  if (!hasRelatedTest(file)) {
    return {
      decision: 'WARN',
      reason: `新文件 ${file.path} 缺少测试`,
      blockingIssues: []
    };
  }
}
```

---

## 五、严重程度调整

### 5.1 基于上下文调整

```typescript
// 根据代码上下文调整严重程度
function adjustSeverity(issue: Issue, context: CodeContext): Severity {
  let severity = issue.severity;

  // 1. 测试文件中降级
  if (context.isTestFile) {
    severity = downgrade(severity);
  }

  // 2. 配置文件中降级
  if (context.isConfigFile) {
    severity = downgrade(severity);
  }

  // 3. 生产代码中保持原级别
  if (context.isProductionCode) {
    // 保持原级别
  }

  // 4. 关键路径升级
  if (context.isCriticalPath) {
    severity = upgrade(severity);
  }

  return severity;
}

function downgrade(severity: Severity): Severity {
  const levels = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const index = levels.indexOf(severity);
  return levels[Math.min(index + 1, levels.length - 1)];
}

function upgrade(severity: Severity): Severity {
  const levels = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const index = levels.indexOf(severity);
  return levels[Math.max(index - 1, 0)];
}
```

### 5.2 自定义配置

```yaml
# .codeguard.yml
severity_overrides:
  # 提升某些规则的严重程度
  NL-001: CRITICAL  # 空值检查提升为严重

  # 降低某些规则的严重程度
  ES-006: LOW       # console 语句降级

  # 禁用某些规则
  LG-003: false     # 禁用永真条件检查
```

---

## 六、工作量估算

### 6.1 修复工作量定义

| 工作量 | 时间范围 | 典型场景 |
|-------|---------|---------|
| S (Small) | < 1 小时 | 添加可选链、修改导入 |
| M (Medium) | 1-4 小时 | 重构函数、添加类型 |
| L (Large) | > 4 小时 | 架构调整、大量重构 |

### 6.2 工作量估算规则

```typescript
function estimateEffort(issue: Issue): Effort {
  switch (issue.category) {
    case '空值异常':
      return 'S';  // 通常只需添加 ?.

    case '条件判断错误':
      return 'S';  // 修改运算符

    case 'Hook 依赖缺失':
      return issue.dependencies > 3 ? 'M' : 'S';

    case '状态直接修改':
      return 'M';  // 需要 setState 重写

    case 'XSS 风险':
      return 'M';  // 需要 sanitize 库

    case '测试失败':
      return 'M';  // 需要调试和修复

    case '循环依赖':
      return 'L';  // 可能需要重构

    default:
      return 'S';
  }
}
```

---

## 七、报告中的严重程度展示

### 7.1 问题分组

```markdown
## 问题详情

### 🔴 CRITICAL (2)
必须修复，阻塞提交

| # | 类别 | 位置 | 问题 | 建议 | 工作量 |
|---|-----|------|------|------|-------|
| 1 | 安全漏洞 | src/api.ts:45 | 硬编码 API 密钥 | 移至环境变量 | S |
| 2 | React Hook | src/User.tsx:12 | useEffect 依赖缺失 | 添加 userId 到依赖 | S |

### 🟠 HIGH (3)
建议修复，达到 3 个将阻塞提交

| # | 类别 | 位置 | 问题 | 建议 | 工作量 |
|---|-----|------|------|------|-------|
| 1 | 空值异常 | src/User.tsx:45 | user.profile 可能为 undefined | 使用可选链 | S |

### 🟡 MEDIUM (4)
可选修复，建议后续迭代处理

...

### 🟢 LOW (1)
低优先级，可忽略

...
```

### 7.2 统计摘要

```markdown
## 统计摘要

| 严重程度 | 数量 | 阻塞状态 |
|---------|------|---------|
| 🔴 CRITICAL | 2 | 阻塞 |
| 🟠 HIGH | 3 | 阻塞 (>=3) |
| 🟡 MEDIUM | 4 | 通过 |
| 🟢 LOW | 1 | 通过 |

**总健康分数**: 65/100
**决策**: ❌ COMMIT: NO
```
