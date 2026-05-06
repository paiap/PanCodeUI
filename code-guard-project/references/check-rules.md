# 检查规则定义

代码守护者使用的检查规则详细定义。

---

## 一、静态分析规则

### 1.1 TypeScript 规则

| 规则ID | 规则名称 | 严重程度 | 说明 |
|-------|---------|---------|------|
| TS-001 | 类型不匹配 | HIGH | 变量赋值类型与声明类型不匹配 |
| TS-002 | 可能为 undefined | HIGH | 访问可能为 undefined 的值 |
| TS-003 | 可能为 null | HIGH | 访问可能为 null 的值 |
| TS-004 | 找不到模块 | CRITICAL | 导入的模块不存在 |
| TS-005 | 找不到名称 | CRITICAL | 使用的变量/函数未定义 |
| TS-006 | 缺少返回值 | HIGH | 函数声明了返回类型但未返回 |
| TS-007 | 参数类型错误 | HIGH | 函数调用参数类型不匹配 |
| TS-008 | 属性不存在 | HIGH | 访问对象不存在的属性 |
| TS-009 | 只读属性修改 | MEDIUM | 尝试修改只读属性 |
| TS-010 | 重复标识符 | MEDIUM | 重复的变量/函数名 |

### 1.2 ESLint 规则

| 规则ID | ESLint 规则 | 严重程度 | 说明 |
|-------|------------|---------|------|
| ES-001 | @typescript-eslint/no-unused-vars | HIGH | 未使用的变量 |
| ES-002 | @typescript-eslint/no-explicit-any | MEDIUM | 使用 any 类型 |
| ES-003 | react-hooks/exhaustive-deps | CRITICAL | Hook 依赖缺失 |
| ES-004 | react-hooks/rules-of-hooks | CRITICAL | Hook 规则违反 |
| ES-005 | eqeqeq | HIGH | 应使用 === 而非 == |
| ES-006 | no-console | LOW | console 语句 |
| ES-007 | no-var | MEDIUM | 应使用 let/const |
| ES-008 | prefer-const | LOW | 优先使用 const |
| ES-009 | no-duplicate-imports | MEDIUM | 重复导入 |
| ES-010 | no-cycle | HIGH | 循环依赖 |

### 1.3 导入规则

| 规则ID | 规则名称 | 严重程度 | 说明 |
|-------|---------|---------|------|
| IM-001 | 未使用的导入 | MEDIUM | 导入但未使用的模块 |
| IM-002 | 循环依赖 | HIGH | 模块间循环引用 |
| IM-003 | 缺失导入 | CRITICAL | 使用但未导入的模块 |
| IM-004 | 错误导入路径 | HIGH | 导入路径不正确 |

---

## 二、语义审查规则

### 2.1 逻辑错误规则

| 规则ID | 规则名称 | 严重程度 | 检测模式 |
|-------|---------|---------|---------|
| LG-001 | 赋值而非比较 | HIGH | `if (x = y)` |
| LG-002 | 运算符优先级错误 | MEDIUM | `a \|\| b && c` |
| LG-003 | 永真条件 | LOW | `if (true)` |
| LG-004 | 永假条件 | LOW | `if (false)` |
| LG-005 | 循环越界 | HIGH | `i <= arr.length` |
| LG-006 | 无限循环风险 | HIGH | `while(true)` 无 break |
| LG-007 | 状态直接修改 | HIGH | `state.x = y` |
| LG-008 | Hook 依赖缺失 | CRITICAL | useEffect 缺依赖 |
| LG-009 | 渲染时副作用 | HIGH | 渲染中执行异步 |
| LG-010 | Promise 无 catch | MEDIUM | `.then()` 无 `.catch()` |
| LG-011 | async 无 await | LOW | async 函数无 await |
| LG-012 | 闭包陷阱 | HIGH | setTimeout 使用旧值 |

### 2.2 边界条件规则

| 规则ID | 规则名称 | 严重程度 | 检测模式 |
|-------|---------|---------|---------|
| BD-001 | 数组越界访问 | HIGH | `arr[arr.length]` |
| BD-002 | 空数组未处理 | MEDIUM | `arr[0]` 无检查 |
| BD-003 | find 结果未检查 | HIGH | `arr.find()[0]` |
| BD-004 | parseInt 无 radix | MEDIUM | `parseInt(str)` |
| BD-005 | 空字符串未处理 | MEDIUM | `str.trim()` 无检查 |
| BD-006 | 数值溢出风险 | LOW | 大数运算 |
| BD-007 | 负数索引 | MEDIUM | `arr[-1]` |

### 2.3 空值异常规则

| 规则ID | 规则名称 | 严重程度 | 检测模式 |
|-------|---------|---------|---------|
| NL-001 | 可能为 undefined | HIGH | `obj.prop` 无检查 |
| NL-002 | 数组元素可能为空 | HIGH | `arr[i]` 无检查 |
| NL-003 | Map.get 可能为空 | MEDIUM | `map.get(key)` |
| NL-004 | 缺少可选链 | HIGH | 建议使用 `?.` |
| NL-005 | 缺少默认值 | MEDIUM | 建议使用 `??` |
| NL-006 | 解构可能失败 | HIGH | `{ x } = undefined` |

### 2.4 安全漏洞规则

#### 2.4.1 基础安全规则

| 规则ID | 规则名称 | 严重程度 | 检测模式 |
|-------|---------|---------|---------|
| SC-001 | XSS 风险 (React) | CRITICAL | `dangerouslySetInnerHTML` |
| SC-002 | XSS 风险 (原生) | CRITICAL | `.innerHTML =` |
| SC-003 | 硬编码 API 密钥 | CRITICAL | `API_KEY = 'xxx'` |
| SC-004 | 硬编码密码 | CRITICAL | `password = 'xxx'` |
| SC-005 | 日志敏感信息 | HIGH | `console.log(token)` |
| SC-006 | eval 使用 | CRITICAL | `eval(` |
| SC-007 | SQL 拼接 | CRITICAL | `` `SELECT * ${x}` `` |
| SC-008 | 命令注入 | CRITICAL | `exec(userInput)` |

#### 2.4.2 扩展安全规则 (v1.1.0 新增)

| 规则ID | 规则名称 | 严重程度 | 检测模式 |
|-------|---------|---------|---------|
| SC-009 | 原型污染 | HIGH | `__proto__`, `constructor.prototype` |
| SC-010 | 本地存储敏感数据 | HIGH | `localStorage.setItem('token'` |
| SC-011 | 不安全跳转 | HIGH | `window.location = userInput` |
| SC-012 | postMessage 无验证 | MEDIUM | `window.postMessage` 无 origin 检查 |
| SC-013 | 不安全 WebSocket | MEDIUM | `ws://` 非 `wss://` |
| SC-014 | 敏感文件提交 | CRITICAL | `.env`, `credentials.json`, `id_rsa` |
| SC-015 | GitHub Token 泄露 | CRITICAL | `ghp_[a-zA-Z0-9]{36}` |
| SC-016 | AWS Key 泄露 | CRITICAL | `AKIA[0-9A-Z]{16}` |
| SC-017 | 私钥泄露 | CRITICAL | `-----BEGIN.*PRIVATE KEY-----` |
| SC-018 | ReDoS 风险 | MEDIUM | 复杂正则表达式 (嵌套量词) |
| SC-019 | 不安全随机数 | MEDIUM | `Math.random()` 用于安全场景 |
| SC-020 | CORS 配置风险 | HIGH | `Access-Control-Allow-Origin: *` |
| SC-021 | Cookie 安全标志缺失 | MEDIUM | 缺少 HttpOnly/Secure 标志 |
| SC-022 | URL 跳转白名单缺失 | HIGH | `window.location.href = userInput` |
| SC-023 | 正则表达式注入 | HIGH | `new RegExp(userInput)` |
| SC-024 | DOM clobbering | MEDIUM | 全局变量覆盖风险 |

---

## 三、测试验证规则

### 3.1 测试执行规则

| 规则ID | 规则名称 | 严重程度 | 说明 |
|-------|---------|---------|------|
| TV-001 | 测试失败 | HIGH | 断言不通过 |
| TV-002 | 测试超时 | MEDIUM | 测试执行超时 |
| TV-003 | 覆盖率不足 | MEDIUM | 低于阈值 |
| TV-004 | 无关联测试 | LOW | 变更文件无测试 |

### 3.2 覆盖率阈值

| 类型 | 阈值 | 说明 |
|-----|------|------|
| Lines | 80% | 行覆盖率 |
| Branches | 70% | 分支覆盖率 |
| Functions | 80% | 函数覆盖率 |
| Statements | 80% | 语句覆盖率 |

---

## 四、规则优先级

### 4.1 严重程度定义

| 级别 | 含义 | 处理方式 |
|-----|------|---------|
| CRITICAL | 严重错误，必须修复 | 阻塞提交 |
| HIGH | 高危问题，强烈建议修复 | 可能阻塞 |
| MEDIUM | 中等问题，建议修复 | 警告 |
| LOW | 低优先级，可选修复 | 提示 |

### 4.2 规则触发条件

```yaml
# CRITICAL 规则：任何数量都阻塞
critical_threshold: 0

# HIGH 规则：>=3 个阻塞
high_threshold: 3

# MEDIUM 规则：>=5 个警告
medium_threshold: 5

# LOW 规则：仅提示
low_threshold: -1  # 不阻塞
```

---

## 五、规则配置

### 5.1 默认配置

```yaml
rules:
  typescript:
    enabled: true
    strict: true

  eslint:
    enabled: true
    max_warnings: 0

  logic:
    enabled: true

  boundary:
    enabled: true

  null_check:
    enabled: true

  security:
    enabled: true

  test:
    enabled: true
    coverage_threshold: 80
```

### 5.2 自定义配置

在项目根目录创建 `.codeguard.yml`：

```yaml
# 启用/禁用规则
rules:
  LG-001: true      # 启用赋值检查
  LG-002: false     # 禁用运算符检查
  NL-001: HIGH      # 提升严重程度
  SC-001: CRITICAL  # 保持严重程度

# 自定义阈值
thresholds:
  critical: 0
  high: 2
  medium: 5

# 排除文件
exclude:
  - "**/*.stories.tsx"
  - "**/deprecated/**"
```

---

## 六、规则来源

| 规则类别 | 参考来源 |
|---------|---------|
| TypeScript | [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/) |
| ESLint | [ESLint Rules](https://eslint.org/docs/rules/) |
| React Hooks | [React Docs](https://react.dev/reference/react) |
| 安全 | [OWASP Top 10](https://owasp.org/www-project-top-ten/) |
| 最佳实践 | [Clean Code](https://github.com/ryanmcdermott/clean-code-javascript) |
