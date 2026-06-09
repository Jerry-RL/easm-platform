# 系统架构设计

**版本**：v1.0-draft

---

## 1. 架构总览

```
                         ┌─────────────────────────────────────┐
                         │           客户端层                   │
                         │  Web 控制台 (React)  │  开放 API    │
                         └──────────┬──────────────────────────┘
                                    │ HTTPS / JWT
                         ┌──────────▼──────────────────────────┐
                         │           API 网关层                 │
                         │  Express.js  │  认证 │  限流 │ 日志  │
                         └──────────┬──────────────────────────┘
                                    │
          ┌─────────────────────────┼─────────────────────────┐
          │                         │                         │
┌─────────▼─────────┐    ┌─────────▼─────────┐    ┌─────────▼─────────┐
│   业务服务层       │    │   任务调度层       │    │   通知服务层       │
│ org/asset/risk    │    │ Bull + Redis      │    │ email/webhook/IM  │
│ ticket/report     │    │ cron monitor      │    │                   │
└─────────┬─────────┘    └─────────┬─────────┘    └───────────────────┘
          │                         │
          │              ┌──────────▼──────────┐
          │              │   采集引擎层         │
          │              │ Scanner Workers     │
          │              │ (Node/Go 微服务)    │
          │              └──────────┬──────────┘
          │                         │
┌─────────▼─────────────────────────▼─────────────────────────┐
│                        数据层                                │
│  PostgreSQL  │  MongoDB  │  Redis  │  (可选 Neo4j 图谱)      │
└─────────────────────────────────────────────────────────────┘
          │
┌─────────▼───────────────────────────────────────────────────┐
│                   外部集成                                   │
│  FOFA/ZoomEye API │ NVD/CVE │ 钉钉/飞书 │ SIEM/CMDB        │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. 服务模块划分

| 模块 | 职责 | 技术 |
|------|------|------|
| api-gateway | 路由、JWT 校验、RBAC、限流 | Express + middleware |
| org-service | 组织、用户、线索 | Express + PostgreSQL |
| asset-service | 资产台账、搜索、导出 | Express + PostgreSQL + MongoDB |
| scan-service | 测绘任务编排、进度 | Express + Bull Queue |
| scanner-worker | 子域/端口/指纹实际探测 | 独立进程，可水平扩展 |
| monitor-service | 增量监测调度 | node-cron + Bull |
| risk-service | 漏洞关联、评分、攻击路径 | Express + PostgreSQL |
| ticket-service | 工单 CRUD、SLA、复验 | Express + PostgreSQL |
| report-service | 报表生成、订阅 | Express + PDF 库 |
| notify-service | 邮件/Webhook/IM | nodemailer + axios |
| audit-service | 操作审计 | Express + PostgreSQL |

**MVP 阶段**：可合并为单体 Express 应用 + 独立 scanner-worker，降低运维复杂度。

---

## 3. 技术选型

### 3.1 后端

| 组件 | 选型 | 理由 |
|------|------|------|
| 运行时 | Node.js 20 LTS | 与团队栈一致，异步 I/O 适合 API |
| 框架 | Express.js | 轻量、生态成熟 |
| ORM | Prisma 或 Knex | 类型安全 / 灵活 SQL |
| 任务队列 | Bull (Redis) | 可靠任务调度、重试、进度 |
| 校验 | Joi / Zod | 请求参数校验 |
| 日志 | Winston + Morgan | 结构化日志 |

### 3.2 数据存储

| 组件 | 选型 | 用途 |
|------|------|------|
| PostgreSQL 15+ | 主库 | 业务台账、关系数据 |
| MongoDB 6+ | 文档库 | 测绘原始结果、指纹快照 |
| Redis 7+ | 缓存/队列 | Session、任务队列、限流 |

### 3.3 前端

| 组件 | 选型 |
|------|------|
| 框架 | React 18 + TypeScript |
| 构建 | Vite |
| UI | Tailwind CSS + Shadcn UI |
| 状态 | Zustand / React Query |
| 图表 | ECharts |
| 图谱 | AntV G6 |
| 路由 | React Router v6 |

### 3.4 采集引擎

| 能力 | MVP 实现 | 生产增强 |
|------|----------|----------|
| 子域枚举 | 证书透明度 API + DNS 爆破 | 被动 DNS、第三方 API |
| 端口扫描 | Node net + 常见端口 | Masscan/Nmap 集成 |
| 指纹识别 | HTTP 特征匹配规则库 | Wappalyzer 类引擎 |
| 漏洞关联 | CVE 本地库 + CPE 匹配 | 威胁情报 API |

Scanner Worker 建议独立为 **Go 或 Python** 服务（MVP 可用 Node），通过 Redis 队列与主服务通信。

---

## 4. 核心流程设计

### 4.1 测绘任务流程

```mermaid
sequenceDiagram
    participant API as API Service
    participant Q as Redis Queue
    participant W as Scanner Worker
    participant PG as PostgreSQL
    participant MG as MongoDB

    API->>PG: 创建 scan_task (pending)
    API->>Q: 入队 scan_task
    Q->>W: 消费任务
    W->>W: Step1 子域枚举
    W->>MG: 存原始结果
    W->>API: 更新进度 25%
    W->>W: Step2 存活探测
    W->>W: Step3 端口扫描
    W->>W: Step4 指纹识别
    W->>PG: Upsert assets
    W->>PG: 写入 asset_changes
    W->>PG: 更新 task (completed)
    W->>API: Webhook/内部事件
```

**Pseudocode — Scanner Worker 主循环:**
```
WHILE true:
  task = DEQUEUE scan:queue
  IF task IS NULL: SLEEP 1s; CONTINUE

  clues = LOAD clues BY task.clueIds
  allTargets = []

  FOR clue IN clues:
    IF task.scanTypes includes 'subdomain':
      subs = enumerateSubdomains(clue.value)
      SAVE raw to MongoDB
      allTargets += subs
    END IF
  END FOR

  FOR target IN dedupe(allTargets):
    IF NOT isAlive(target): CONTINUE
    ports = scanPorts(target, task.options.portRange)
    FOR port IN ports:
      fp = fingerprint(target, port)
      asset = upsertAsset(task.orgId, target, port, fp)
      recordChanges(asset, fp)
    END FOR
  END FOR

  UPDATE task.status = completed, stats = {...}
  EMIT event scan.completed
```

### 4.2 增量监测流程

```
EVERY monitor_policy.interval:
  assets = SELECT confirmed assets IN policy.scope
  FOR asset IN assets:
    current = rescan(asset)
    IF changed(current, asset.snapshot):
      INSERT asset_change
      IF matches alert_rule:
        INSERT alert
        NOTIFY channels
      UPDATE asset
    END IF
  END FOR
```

### 4.3 风险评分算法（简化版）

```
FUNCTION calculateRiskScore(asset, vulnerabilities, exposure):
  baseScore = 0

  -- 资产重要性 (0-30)
  importanceMap = { critical: 30, high: 20, medium: 10, low: 5 }
  baseScore += importanceMap[asset.importance]

  -- 漏洞严重度 (0-40)
  FOR vuln IN vulnerabilities:
    baseScore += cvssToPoints(vuln.cvss_score)  -- max 40
  END FOR

  -- 暴露面 (0-20)
  IF asset.port IN [22, 3389, 3306, 6379]: baseScore += 15
  IF asset.protocol == 'http' AND NOT asset.ssl: baseScore += 10
  IF asset.category == 'shadow': baseScore += 10

  -- 在野利用 (0-10)
  IF any vuln.inWildExploit: baseScore += 10

  RETURN min(baseScore, 100)
END FUNCTION
```

---

## 5. 安全设计

| 层面 | 措施 |
|------|------|
| 传输 | 全站 HTTPS，HSTS |
| 认证 | JWT (access 1h + refresh 7d)，API Key 哈希存储 |
| 授权 | RBAC + 组织数据范围 middleware |
| 输入 | 参数校验、SQL 参数化、FOFA 语法白名单解析 |
| 测绘 | 必须 authorized=true；扫描速率限制；IP 黑名单 |
| 审计 | 关键操作全量日志，180 天保留 |
| 密钥 | 环境变量 / Vault，禁止入库明文 |
| 多租户 | org_id 强制过滤，防越权 |

---

## 6. 部署架构

### 6.1 开发环境

```yaml
# docker-compose.dev.yml 概要
services:
  api:
    build: ./backend
    ports: ["3000:3000"]
    depends_on: [postgres, mongodb, redis]
  scanner:
    build: ./scanner
    depends_on: [redis]
  web:
    build: ./frontend
    ports: ["5173:5173"]
  postgres:
    image: postgres:15
  mongodb:
    image: mongo:6
  redis:
    image: redis:7
```

### 6.2 生产环境（参考）

```
                    ┌─────────────┐
                    │   Nginx     │
                    │  (SSL/LB)   │
                    └──────┬──────┘
           ┌───────────────┼───────────────┐
           │               │               │
    ┌──────▼──────┐ ┌──────▼──────┐ ┌──────▼──────┐
    │  API x N    │ │ Scanner x M │ │  Web (CDN)  │
    └──────┬──────┘ └──────┬──────┘ └─────────────┘
           │               │
    ┌──────▼───────────────▼──────┐
    │  PostgreSQL (主从)           │
    │  MongoDB (副本集)            │
    │  Redis (哨兵/集群)           │
    └─────────────────────────────┘
```

---

## 7. 目录结构（规划）

```
easm-platform/
├── README.md
├── docs/                    # 设计文档（当前）
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── config/
│   │   ├── middleware/      # auth, rbac, rateLimit, audit
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/          # Prisma schema
│   │   ├── queues/          # Bull workers
│   │   └── utils/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── package.json
│   └── Dockerfile
├── scanner/
│   ├── src/
│   │   ├── worker.js
│   │   ├── modules/
│   │   │   ├── subdomain.js
│   │   │   ├── portscan.js
│   │   │   └── fingerprint.js
│   │   └── fingerprints/    # 指纹规则 JSON
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── pages/           # Dashboard, Assets, Alerts, Tickets...
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/        # API client
│   │   └── types/
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## 8. 集成接口

| 外部系统 | 集成方式 | 用途 |
|----------|----------|------|
| FOFA / ZoomEye | REST API | 补充测绘数据 |
| NVD / CVE | JSON Feed 同步 | 漏洞库 |
| 钉钉 / 飞书 | Webhook Bot | 告警通知 |
| Jira / ServiceNow | REST API | 工单同步（V1.0） |
| SIEM | Webhook 出站 | 告警推送 |
| CMDB | REST API 双向 | 资产同步（V1.0） |

---

## 9. 监控与运维

| 项 | 方案 |
|----|------|
| 健康检查 | GET /health (DB + Redis ping) |
| 指标 | Prometheus + Grafana（任务队列深度、扫描耗时、API QPS） |
| 日志 | ELK / Loki 集中收集 |
| 告警 | 队列积压、扫描失败率、DB 连接池 |
| 备份 | PG 每日全备 + WAL；Mongo 定期快照 |

---

## 10. 扩展路线

| 版本 | 架构演进 |
|------|----------|
| MVP | 单体 API + 单 Worker |
| V1.0 | API 多实例 + Worker 池 + 读写分离 |
| V2.0 | 微服务拆分、Neo4j 图谱、多区域 Scanner 节点 |
