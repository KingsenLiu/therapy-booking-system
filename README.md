# 言语治疗预约系统 (Therapy Booking System)

前后端分离 + 异步任务队列架构，支持高并发预约、邮件通知、治疗师后台。

## 技术栈

- **前端**: Next.js 14
- **后端**: Node.js + Express
- **数据库**: PostgreSQL
- **缓存/队列**: Redis (分布式锁 + Bull 任务队列)
- **邮件**: Nodemailer

## 快速启动

### 1. 启动数据库与 Redis

```bash
cd therapy-booking-system
docker compose up -d
# 或: docker-compose up -d
```

### 2. 初始化数据库

PostgreSQL 启动后会自动执行 `database/init.sql` 创建表结构。

### 3. 启动后端

```bash
cd backend
npm install
npm run seed    # 生成未来 14 天可预约时段
npm run dev
```

后端默认运行在 http://localhost:4000

### 4. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端默认运行在 http://localhost:3000

## 环境变量

创建 `backend/.env`（可选）：

```
PORT=4000
PG_HOST=localhost
PG_PORT=5432
PG_USER=therapy
PG_PASSWORD=therapy_dev_2025
PG_DATABASE=therapy_booking
REDIS_HOST=localhost
REDIS_PORT=6379
SESSION_SECRET=your-secret
SMTP_HOST=smtp.example.com
SMTP_USER=
SMTP_PASS=
APP_URL=http://localhost:3000
```

## 核心功能

- **顾客端**: 选择服务、治疗师、日期时段，填写信息完成预约
- **并发控制**: Redis 分布式锁 + 数据库事务，防止超卖
- **槽位状态机**: Available → Reserved (10min) → Booked
- **邮件流水线**: 即时确认（含 .ics 日历）、24h 提醒、治疗后跟进
- **取消预约**: 通过邮件中的 Token 链接，需提前 24 小时
- **治疗师后台**: 今日概览、收入统计、状态管理

## API 概览

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/services | 服务列表 |
| GET | /api/therapists | 治疗师列表 |
| GET | /api/appointments/slots | 可预约时段 |
| POST | /api/appointments/reserve | 预留时段 |
| POST | /api/appointments | 创建预约 |
| POST | /api/appointments/cancel | 取消预约 (通过 token) |
| PATCH | /api/appointments/:id/status | 更新预约状态 |
| GET | /api/dashboard/today | 今日预约 |
| GET | /api/dashboard/revenue | 收入统计 |

## 项目结构

```
therapy-booking-system/
├── backend/           # Express API
│   ├── src/
│   │   ├── routes/    # 路由
│   │   ├── services/  # 邮件服务
│   │   ├── queues/    # Bull 任务队列
│   │   └── scripts/   # 定时任务、种子脚本
├── frontend/          # Next.js
│   └── src/app/
├── database/          # SQL 初始化
└── docker-compose.yml
```
