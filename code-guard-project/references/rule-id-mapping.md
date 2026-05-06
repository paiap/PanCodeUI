# 规则 ID 映射表

本文档建立内部规则 ID 与原始错误码之间的映射关系，确保一致性。

---

## 一、TypeScript 规则映射

| 内部 ID | 原始错误码 | 规则名称 | 严重程度 | 说明 |
|---------|-----------|---------|---------|------|
| TS-001 | TS2322 | 类型不匹配 | HIGH | 变量赋值类型与声明类型不匹配 |
| TS-002 | TS2532 | 可能为 undefined | HIGH | 访问可能为 undefined 的值 |
| TS-003 | TS2531 | 可能为 null | HIGH | 访问可能为 null 的值 |
| TS-004 | TS2307 | 找不到模块 | CRITICAL | 导入的模块不存在 |
| TS-005 | TS2304 | 找不到名称 | CRITICAL | 使用的变量/函数未定义 |
| TS-006 | TS2355 | 缺少返回值 | HIGH | 函数声明了返回类型但未返回 |
| TS-007 | TS2345 | 参数类型错误 | HIGH | 函数调用参数类型不匹配 |
| TS-008 | TS2339 | 属性不存在 | HIGH | 访问对象不存在的属性 |
| TS-009 | TS2540 | 只读属性修改 | MEDIUM | 尝试修改只读属性 |
| TS-010 | TS2300 | 重复标识符 | MEDIUM | 重复的变量/函数名 |
| TS-011 | TS2724 | 重复导入 | MEDIUM | 同一模块被重复导入 |
| TS-012 | TS6133 | 未使用变量 | LOW | 声明但未使用的变量 |

## 二、ESLint 规则映射

| 内部 ID | ESLint 规则 | 规则名称 | 严重程度 | 说明 |
|---------|------------|---------|---------|------|
| ES-001 | @typescript-eslint/no-unused-vars | 未使用变量 | HIGH | 声明但未使用的变量 |
| ES-002 | @typescript-eslint/no-explicit-any | 使用 any 类型 | MEDIUM | 使用 any 类型 |
| ES-003 | react-hooks/exhaustive-deps | Hook 依赖缺失 | CRITICAL | useEffect 缺少依赖 |
| ES-004 | react-hooks/rules-of-hooks | Hook 规则违反 | CRITICAL | 不正确使用 Hooks |
| ES-005 | eqeqeq | 应使用 === | HIGH | 使用 == 而非 === |
| ES-006 | no-console | console 语句 | LOW | 包含 console 语句 |
| ES-007 | no-var | 应使用 let/const | MEDIUM | 使用 var 声明变量 |
| ES-008 | prefer-const | 优先使用 const | LOW | 可使用 const 但使用了 let |
| ES-009 | no-duplicate-imports | 重复导入 | MEDIUM | 同一模块重复导入 |
| ES-010 | import/no-cycle | 循环依赖 | HIGH | 模块间循环引用 |

## 三、语义审查规则映射

### 3.1 逻辑错误规则

| 内部 ID | 规则名称 | 严重程度 | 检测模式 |
|---------|---------|---------|---------|
| LG-001 | 赋值而非比较 | HIGH | `if (x = y)` |
| LG-002 | 运算符优先级错误 | MEDIUM | `a \|\| b && c` |
| LG-003 | 永真条件 | LOW | `if (true)` 或 `if (!!x)` |
| LG-004 | 永假条件 | LOW | `if (false)` 或 `if (x && !x)` |
| LG-005 | 循环越界 | HIGH | `i <= arr.length` |
| LG-006 | 无限循环风险 | HIGH | `while(true)` 无 break |
| LG-007 | 状态直接修改 | HIGH | `state.x = y` |
| LG-008 | Hook 依赖缺失 | CRITICAL | useEffect 缺依赖 |
| LG-009 | 渲染时副作用 | HIGH | 渲染中执行异步 |
| LG-010 | Promise 无 catch | MEDIUM | `.then()` 无 `.catch()` |
| LG-011 | async 无 await | LOW | async 函数无 await |
| LG-012 | 闭包陷阱 | HIGH | setTimeout 使用旧值 |

### 3.2 边界条件规则

| 内部 ID | 规则名称 | 严重程度 | 检测模式 |
|---------|---------|---------|---------|
| BD-001 | 数组越界访问 | HIGH | `arr[arr.length]` |
| BD-002 | 空数组未处理 | MEDIUM | `arr[0]` 无检查 |
| BD-003 | find 结果未检查 | HIGH | `arr.find().x` |
| BD-004 | parseInt 无 radix | MEDIUM | `parseInt(str)` |
| BD-005 | 空字符串未处理 | MEDIUM | `str.trim()` 无检查 |
| BD-006 | 数值溢出风险 | LOW | 大数运算 |
| BD-007 | 负数索引 | MEDIUM | `arr[-1]` |

### 3.3 空值异常规则

| 内部 ID | 规则名称 | 严重程度 | 检测模式 |
|---------|---------|---------|---------|
| NL-001 | 可能为 undefined | HIGH | `obj.prop` 无检查 |
| NL-002 | 数组元素可能为空 | HIGH | `arr[i]` 无检查 |
| NL-003 | Map.get 可能为空 | MEDIUM | `map.get(key)` |
| NL-004 | 缺少可选链 | HIGH | 建议使用 `?.` |
| NL-005 | 缺少默认值 | MEDIUM | 建议使用 `??` |
| NL-006 | 解构可能失败 | HIGH | `{ x } = undefined` |

## 四、安全漏洞规则映射

### 4.1 基础安全规则

| 内部 ID | 规则名称 | 严重程度 | 检测模式 |
|---------|---------|---------|---------|
| SC-001 | XSS 风险 (React) | CRITICAL | `dangerouslySetInnerHTML` |
| SC-002 | XSS 风险 (原生) | CRITICAL | `.innerHTML =` |
| SC-003 | 硬编码 API 密钥 | CRITICAL | `API_KEY = 'xxx'` |
| SC-004 | 硬编码密码 | CRITICAL | `password = 'xxx'` |
| SC-005 | 日志敏感信息 | HIGH | `console.log(token)` |
| SC-006 | eval 使用 | CRITICAL | `eval(` |
| SC-007 | SQL 拼接 | CRITICAL | `` `SELECT * ${x}` `` |
| SC-008 | 命令注入 | CRITICAL | `exec(userInput)` |

### 4.2 扩展安全规则 (v1.1.0 新增)

| 内部 ID | 规则名称 | 严重程度 | 检测模式 |
|---------|---------|---------|---------|
| SC-009 | 原型污染 | HIGH | `__proto__`, `constructor.prototype` |
| SC-010 | 本地存储敏感数据 | HIGH | `localStorage.setItem('token'` |
| SC-011 | 不安全跳转 | HIGH | `window.location = userInput` |
| SC-012 | postMessage 无验证 | MEDIUM | `window.postMessage` 无 origin 检查 |
| SC-013 | 不安全 WebSocket | MEDIUM | `ws://` 非 `wss://` |
| SC-014 | 敏感文件提交 | CRITICAL | `.env`, `credentials.json`, `id_rsa` |
| SC-015 | GitHub Token 泄露 | CRITICAL | `ghp_[a-zA-Z0-9]{36}` |
| SC-016 | AWS Key 泄露 | CRITICAL | `AKIA[0-9A-Z]{16}` |
| SC-017 | 私钥泄露 | CRITICAL | `-----BEGIN.*PRIVATE KEY-----` |
| SC-018 | ReDoS 风险 | MEDIUM | 复杂正则表达式 |

## 五、测试验证规则

| 内部 ID | 规则名称 | 严重程度 | 说明 |
|---------|---------|---------|------|
| TV-001 | 测试失败 | HIGH | 断言不通过 |
| TV-002 | 测试超时 | MEDIUM | 测试执行超时 |
| TV-003 | 覆盖率不足 | MEDIUM | 低于阈值 |
| TV-004 | 无关联测试 | LOW | 变更文件无测试 |

## 六、规则严重程度可配置性

| 规则类别 | 可配置严重程度 | 可禁用 |
|---------|--------------|--------|
| CRITICAL 规则 | ❌ 不可降级 | ❌ 不可禁用 |
| HIGH 规则 | ✅ 可升级为 CRITICAL | ⚠️ 可禁用（需明确声明） |
| MEDIUM 规则 | ✅ 可调整 | ✅ 可禁用 |
| LOW 规则 | ✅ 可调整 | ✅ 可禁用 |

### 6.1 配置示例

```yaml
# .codeguard.yml
severity_overrides:
  # 提升严重程度
  NL-001: CRITICAL    # 空值检查提升为严重
  LG-008: CRITICAL    # Hook 依赖缺失

  # 降低严重程度
  ES-006: LOW         # console 语句降级
  LG-003: false       # 禁用永真条件检查
  LG-004: false       # 禁用永假条件检查
```

---

## 七、敏感信息检测正则表达式

```typescript
const SENSITIVE_PATTERNS = [
  // API Keys
  { pattern: /(?:api[_-]?key|apikey)\s*[=:]\s*['"][^'"]{20,}['"]/gi, id: 'SC-003' },

  // Passwords
  { pattern: /(?:password|passwd|pwd)\s*[=:]\s*['"][^'"]{8,}['"]/gi, id: 'SC-004' },

  // Tokens
  { pattern: /(?:token|secret|auth)\s*[=:]\s*['"][^'"]{10,}['"]/gi, id: 'SC-005' },

  // GitHub Token
  { pattern: /ghp_[a-zA-Z0-9]{36}/, id: 'SC-015' },

  // AWS Access Key
  { pattern: /AKIA[0-9A-Z]{16}/, id: 'SC-016' },

  // Private Key
  { pattern: /-----BEGIN (?:RSA |DSA |EC |OPENSSH )?PRIVATE KEY-----/, id: 'SC-017' },

  // Database Connection String
  { pattern: /(?:mongodb|mysql|postgres|redis):\/\/[^:]+:[^@]+@/, id: 'SC-003' },
];
```

---

**版本:** 1.1.0
**最后更新:** 2026-03-04
