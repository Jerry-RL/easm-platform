# EASM Platform — 全网资产管理系统

> External Attack Surface Management（外部攻击面管理）平台  
> 以攻击者视角，对企业互联网暴露资产进行 **发现 → 盘点 → 监测 → 评估 → 处置 → 复验** 闭环管理。

## 项目概述

本仓库为 **全网资产管理系统** 的设计与规划文档，适用于安全运营团队、企业 IT 及合规审计场景。系统对标行业 EASM 产品（ZoomEye EASM、微步资产测绘、网御 AEM、百度 HOSTEYE/AISOC 等能力）。

### 核心能力

- 互联网资产自动发现与测绘（主被动结合）
- 影子资产 / 无主资产识别
- 持续变更监测与告警
- 漏洞与暴露面风险评估
- 攻击路径推演
- 工单闭环处置
- 合规报表与开放 API

## 文档目录

| 文档 | 说明 |
|------|------|
| [docs/PRD.md](./docs/PRD.md) | 产品需求文档：用户故事、验收标准、业务流程 |
| [docs/API-DESIGN.md](./docs/API-DESIGN.md) | RESTful API 接口设计 |
| [docs/DATABASE-ER.md](./docs/DATABASE-ER.md) | 数据库 ER 设计与表结构 |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | 系统架构与技术选型 |
| [docs/DEVELOPMENT-TASKS.md](./docs/DEVELOPMENT-TASKS.md) | 分期开发任务清单 |

## 快速开始

### 1. 环境准备

- Node.js >= 20
- Docker Desktop（用于 PostgreSQL、MongoDB、Redis）

### 2. 安装依赖

```bash
cd E:\lijingwei-github\easm-platform
cp .env.example .env
npm run install:all
```

### 3. 启动基础设施

```bash
npm run dev:infra
```

### 4. 初始化数据库

```bash
npm run db:setup
```

### 5. 启动开发服务（三个终端）

```bash
# 终端 1 — API
npm run dev:api

# 终端 2 — Scanner Worker
npm run dev:scanner

# 终端 3 — Web 前端
npm run dev:web
```

### 6. 访问

| 服务 | 地址 |
|------|------|
| Web 控制台 | http://localhost:5173 |
| API | http://localhost:3000 |
| 健康检查 | http://localhost:3000/api/v1/health |

**默认登录账号**（见 `.env` 中 `SEED_ADMIN_*`）：
- 邮箱：`admin@example.com`
- 密码：`Admin@123456`

### Docker 一键启动（可选）

```bash
docker compose up -d
```

## 项目结构

```
easm-platform/
├── backend/          # Express API + Prisma
├── scanner/          # Bull 队列扫描 Worker（复用 backend Prisma Client）
├── frontend/         # React + Vite 控制台
├── docs/             # 设计文档
├── docker-compose.yml
└── .env.example
```

## MVP2 功能

| 模块 | 功能 |
|------|------|
| 指纹识别 | 120+ 规则库，Header/Body/Title 匹配 |
| 变更检测 | 指纹/Title 变更自动记录 |
| 增量监测 | 可配置周期策略，Scheduler 自动调度 |
| 告警中心 | 新资产/变更告警，确认/误报，1h 聚合 |
| 通知渠道 | Webhook、钉钉、飞书、邮件（模拟） |
| 高级搜索 | FOFA 语法：`domain="x" && port="443"` |
| 变更历史 | 全局变更 Timeline |

## MVP1 功能

| 模块 | 功能 |
|------|------|
| 资产线索 | 录入/列表/删除，6 种线索类型，授权确认 |
| 测绘任务 | 创建/列表/详情/取消/重试，Bull 队列异步执行 |
| 资产台账 | 列表/搜索/详情/认领/忽略/CSV 导出 |
| Scanner | 子域→端口→指纹流水线，资产 Upsert 入库 |

## 技术栈（规划）

| 层级 | 技术 |
|------|------|
| 后端 | Node.js + Express.js |
| 数据库 | PostgreSQL、MongoDB、Redis |
| 认证 | JWT |
| 前端 | React.js + TypeScript + Tailwind CSS |
| 部署 | Docker（可选） |

## 分期规划

| 阶段 | 范围 |
|------|------|
| MVP1 | 线索录入 + 子域/IP 发现 + 基础台账 + 导出 |
| MVP2 | 指纹识别 + 变更监测 + 基础告警 |
| MVP3 | 漏洞关联 + 风险评分 + 工单 |
| V1.0 | 攻击路径 + 情报 + 合规报表 + 开放 API |

## 参考

- [ZoomEye 互联网攻击面管理平台](https://easm.zoomeye.org/easm/)
- [微步资产测绘](https://x.threatbook.com/v5/mapping)
- [百度 HOSTEYE 资产清点](https://cloud.baidu.com/doc/HOSTEYE/s/Kkg7qo2od)

## 许可证

内部项目文档，仅供设计与开发参考。
