# 报告脱敏指南

本文档定义报告输出时的敏感信息脱敏规则，防止敏感信息泄露。

---

## 一、脱敏原则

1. **最小必要原则**: 只脱敏必要的敏感信息
2. **可追溯原则**: 脱敏后保留足够上下文用于问题定位
3. **安全优先**: 宁可过度脱敏，不可遗漏

---

## 二、脱敏规则

### 2.1 敏感信息类型

| 类型 | 正则模式 | 脱敏替换 |
|-----|---------|---------|
| API Key | `(?:api[_-]?key\|apikey)\s*[=:]\s*['"][^'"]{20,}['"]` | `API_KEY=***REDACTED***` |
| Token | `(?:token\|bearer)\s*[=:]\s*['"][^'"]{10,}['"]` | `token=***REDACTED***` |
| 密码 | `(?:password\|passwd\|pwd)\s*[=:]\s*['"][^'"]{8,}['"]` | `password=***REDACTED***` |
| 密钥字符串 | `['"][a-zA-Z0-9]{20,}['"]` | `'***REDACTED***'` |
| GitHub Token | `ghp_[a-zA-Z0-9]{36}` | `ghp_***REDACTED***` |
| AWS Key | `AKIA[0-9A-Z]{16}` | `AKIA***REDACTED***` |
| 私钥 | `-----BEGIN.*PRIVATE KEY-----` | `-----BEGIN PRIVATE KEY [REDACTED]-----` |
| 连接字符串 | `(?:mongodb\|mysql\|postgres\|redis):\/\/[^:]+:[^@]+@` | `db://***REDACTED***@host` |
| JWT | `eyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*` | `eyJ***REDACTED***` |
| 邮箱 | `[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}` | `u***@example.com` |
| 手机号 | `1[3-9]\d{9}` | `1**********` |
| 身份证 | `[1-6][1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d{3})\d{3}[0-9Xx]` | `******************` |
| IP 地址 | `\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}` | `*.*.*.*` |

### 2.2 代码片段脱敏

```typescript
interface SanitizeResult {
  original: string;
  sanitized: string;
  hasChanges: boolean;
  redactedCount: number;
}

/**
 * 脱敏报告中的敏感信息
 */
function sanitizeReportContent(content: string): SanitizeResult {
  let sanitized = content;
  let redactedCount = 0;

  // API Key 模式
  const patterns = [
    // API Keys
    {
      pattern: /(?:api[_-]?key|apikey)\s*[=:]\s*['"][^'"]{20,}['"]/gi,
      replacement: 'API_KEY="***REDACTED***"'
    },
    // Tokens
    {
      pattern: /(?:token|bearer)\s*[=:]\s*['"][^'"]{10,}['"]/gi,
      replacement: 'token="***REDACTED***"'
    },
    // Passwords
    {
      pattern: /(?:password|passwd|pwd)\s*[=:]\s*['"][^'"]{8,}['"]/gi,
      replacement: 'password="***REDACTED***"'
    },
    // GitHub Token
    {
      pattern: /ghp_[a-zA-Z0-9]{36}/g,
      replacement: 'ghp_***REDACTED***'
    },
    // AWS Access Key
    {
      pattern: /AKIA[0-9A-Z]{16}/g,
      replacement: 'AKIA***REDACTED***'
    },
    // Private Key
    {
      pattern: /-----BEGIN (?:RSA |DSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END.*KEY-----/g,
      replacement: '-----BEGIN PRIVATE KEY [REDACTED]-----'
    },
    // Connection Strings
    {
      pattern: /(?:mongodb|mysql|postgres|redis):\/\/[^:]+:[^@]+@[^\/]+/gi,
      replacement: 'db://***REDACTED***@host'
    },
    // JWT Tokens
    {
      pattern: /eyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*/g,
      replacement: 'eyJ***REDACTED***'
    },
    // Generic Secrets (长字符串)
    {
      pattern: /['"][a-zA-Z0-9]{32,}['"]/g,
      replacement: '"***REDACTED***"'
    }
  ];

  for (const { pattern, replacement } of patterns) {
    const matches = sanitized.match(pattern);
    if (matches) {
      redactedCount += matches.length;
      sanitized = sanitized.replace(pattern, replacement);
    }
  }

  return {
    original: content,
    sanitized,
    hasChanges: redactedCount > 0,
    redactedCount
  };
}

/**
 * 脱敏堆栈跟踪中的路径
 */
function sanitizeStackTrace(stack: string): string {
  // 保留文件名和行号，脱敏用户路径
  return stack.replace(
    /\/Users\/[^\/]+\/|\/home\/[^\/]+\/|\/Users\/[^\/]+\//g,
    '/**USER**/'
  );
}

/**
 * 脱敏环境变量值
 */
function sanitizeEnvVars(content: string): string {
  // 脱敏 process.env 的值
  return content.replace(
    /process\.env\.(\w+)\s*[=!:]+\s*['"][^'"]{5,}['"]/gi,
    'process.env.$1 = "***REDACTED***"'
  );
}
```

---

## 三、脱敏级别

| 级别 | 描述 | 适用场景 |
|-----|------|---------|
| `strict` | 脱敏所有匹配的敏感信息 | 默认级别 |
| `moderate` | 保留部分上下文，脱敏核心敏感值 | 需要调试信息时 |
| `minimal` | 仅脱敏 CRITICAL 级别敏感信息 | 内部审计时 |

### 配置示例

```yaml
# .codeguard.yml
report:
  sanitize:
    enabled: true
    level: strict  # strict | moderate | minimal

    # 自定义脱敏规则
    custom_patterns:
      - pattern: "COMPANY_SECRET=\\w+"
        replacement: "COMPANY_SECRET=***REDACTED***"
```

---

## 四、报告输出处理

### 4.1 报告生成时自动脱敏

```typescript
async function generateReport(
  analysisResults: AnalysisResults,
  config: CodeGuardConfig
): Promise<Report> {
  let reportContent = buildReportMarkdown(analysisResults);

  // 应用脱敏
  if (config.report?.sanitize?.enabled !== false) {
    const sanitizeResult = sanitizeReportContent(reportContent);
    reportContent = sanitizeResult.sanitized;

    if (sanitizeResult.hasChanges) {
      console.log(`🔒 已脱敏 ${sanitizeResult.redactedCount} 处敏感信息`);
    }
  }

  return {
    content: reportContent,
    metadata: {
      sanitized: config.report?.sanitize?.enabled !== false,
      timestamp: new Date().toISOString()
    }
  };
}
```

### 4.2 脱敏日志输出

```typescript
function logWithSanitization(message: string, data: any): void {
  const dataStr = JSON.stringify(data, null, 2);
  const { sanitized } = sanitizeReportContent(dataStr);
  console.log(message, sanitized);
}
```

---

## 五、报告文件安全

### 5.1 文件权限

```bash
# 设置报告文件权限为仅所有者可读写
chmod 600 code-guard-report-*.md
```

### 5.2 报告清理

```yaml
# .codeguard.yml
report:
  retention_days: 7    # 保留 7 天
  auto_cleanup: true   # 自动清理过期报告
```

---

## 六、注意事项

1. **不要在日志中记录原始敏感信息**
2. **报告文件不应提交到版本控制**
3. **定期清理历史报告**
4. **内部共享报告时需再次检查**

---

**版本:** 1.1.0
**最后更新:** 2026-03-04
