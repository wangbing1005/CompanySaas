# 工程报价管理系统 — MVP

FastAPI + SQLAlchemy 2.0 + MySQL 的全栈 MVP。后端提供 JSON 接口，自带一套极简前端页面，单服务启动即可演示。

## 技术栈

- Python 3.12 / FastAPI
- SQLAlchemy 2.0 + Alembic（迁移）
- MySQL 5.7（PyMySQL 驱动，utf8mb4）
- 前端：原生 HTML + JS（无框架），由 FastAPI 挂载静态文件
- 密码 bcrypt 哈希

> MVP 简化：**无 token/JWT**。登录返回用户信息，前端把 `user_id` 存本地，后续请求通过请求头 `X-User-Id` 识别身份；管理接口校验角色用于演示权限差异。生产环境需替换为正式认证。

## 目录结构

```
backend/
├── app/
│   ├── core/         # 配置、数据库、安全、业务规则（定金计算）
│   ├── models/       # 数据模型（User / Order / OrderLog / Content）
│   ├── schemas/      # Pydantic 请求/响应模型
│   ├── api/          # 路由：auth / orders / contents / admin + deps
│   ├── seed.py       # 种子脚本：默认管理员
│   └── main.py       # 应用入口（挂载路由 + 静态前端）
├── static/           # 前端页面：index.html + app.js
├── alembic/          # 数据库迁移
├── requirements.txt
└── .env.example
```

## 启动步骤（Windows / Git Bash）

> 本机用 `py` 启动器调用 Python 3.12（`python` 是商店占位符，不可用）。

1. 创建虚拟环境并安装依赖

   ```bash
   cd /d/AI/CompanySaas/backend
   py -m venv .venv
   source .venv/Scripts/activate
   pip install -r requirements.txt
   ```

2. 配置环境变量：复制 `.env.example` 为 `.env`，填入 MySQL 密码

   ```bash
   cp .env.example .env
   # 编辑 .env，把 DATABASE_URL 里的密码改成你的 MySQL root 密码
   ```

3. 创建数据库（MySQL 客户端在 `C:\Program Files\MySQL\MySQL Server 5.7\bin`）

   ```sql
   CREATE DATABASE company_saas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

   > ⚠️ 字符集必须是 `utf8mb4`，否则中文（工程名称、备注等）写入会报 `Incorrect string value`。
   > 若库已存在且为 latin1，需先 `DROP DATABASE company_saas;` 再按上面重建，然后重跑迁移。

4. 执行迁移建表（迁移文件已随仓库提供，首次直接 upgrade 即可）

   ```bash
   alembic upgrade head
   # 如改动了模型需重新生成：alembic revision --autogenerate -m "xxx" && alembic upgrade head
   ```

5. 初始化默认管理员

   ```bash
   py -m app.seed
   ```

6. 启动服务

   ```bash
   uvicorn app.main:app --reload
   # 本机若遇控制台中文编码问题，可加前缀：PYTHONIOENCODING=utf-8 .venv/Scripts/python.exe -m uvicorn app.main:app --reload
   ```

   - **前端演示页：http://127.0.0.1:8000/** ← 打开即可操作
   - API 文档：http://127.0.0.1:8000/docs
   - 健康检查：http://127.0.0.1:8000/health

## 演示账号

| 角色 | 手机号 | 密码 |
|---|---|---|
| 管理员 | 13800000000 | admin123 |
| 客户 | 在前端「登录/注册」自行注册 | — |

验证码登录的 MVP 固定码：`123456`（见 `.env` 的 `MOCK_SMS_CODE`）。

## 接口一览

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/api/auth/register` | 公开 | 注册（默认客户） |
| POST | `/api/auth/login` | 公开 | 密码或验证码登录 |
| POST | `/api/orders` | 登录 | 下单（定金自动计算） |
| GET | `/api/orders` | 登录 | 我的订单（可按状态筛选） |
| GET | `/api/orders/{id}` | 登录 | 订单详情（仅本人，不含内部备注） |
| GET | `/api/contents` | 公开 | 已发布内容（类型/分类/关键词筛选） |
| GET | `/api/contents/{id}` | 公开 | 内容详情 |
| GET | `/api/admin/users` | 管理员 | 用户列表（搜索/筛选） |
| POST | `/api/admin/users/{id}/toggle` | 管理员 | 启用/禁用用户 |
| GET | `/api/admin/orders` | 管理员 | 全部订单 |
| POST | `/api/admin/orders/{id}/status` | 管理员 | 改状态+跟进备注（自动记日志） |
| GET | `/api/admin/orders/{id}/logs` | 管理员 | 订单状态日志 |
| GET/POST/PUT/DELETE | `/api/admin/contents` | 管理员 | 内容增删改查 |

> MVP 身份识别：登录后前端在请求头带 `X-User-Id: <用户id>`，后端据此识别用户与角色。

## 数据模型

| 表 | 说明 |
|---|---|
| `users` | 用户（角色：customer / admin；状态：active / disabled） |
| `orders` | 订单（含工程信息、联系人、定金、状态） |
| `order_logs` | 订单状态变更日志（含管理员跟进备注，仅后台可见） |
| `contents` | 内容（新闻 / 案例 / 资料） |

## MVP 约定

详见 `../需求文档.md` 第九节。
