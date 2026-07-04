# 睿赢 GTM 公网展示部署说明

这个项目是一个适合学校作业公网展示的小型全栈 Demo：

- 后端：Node.js 内置 `http` 服务，提供 `/api/*` 接口
- 数据库：PostgreSQL，通过 `DATABASE_URL` 或 `PGHOST` / `PGPORT` / `PGDATABASE` / `PGUSER` / `PGPASSWORD` 连接
- 前端：`index.html` / `styles.css` / `app.js` 由同一个 Node 服务托管
- 启动命令：`npm start`，实际执行 `node server.js`

> 注意：当前版本不会再回退到 SQLite。缺少 PostgreSQL 连接信息时，服务会在启动阶段直接报错，避免误以为数据已经持久化。

## 1. 推荐方案：Render Web Service + Render PostgreSQL

Render 对这种「Node.js Web Service + PostgreSQL + GitHub 仓库」最省事，适合学校作业让同学、老师通过公网 URL 访问。

### 第一步：上传到 GitHub

如果这个目录还不是 Git 仓库：

```bash
cd /Users/bytedance/ruiying-gtm-diy
git init
git add .
git commit -m "Prepare public deployment"
```

然后在 GitHub 新建一个仓库，例如 `ruiying-gtm-diy`，按 GitHub 页面提示执行：

```bash
git remote add origin https://github.com/你的用户名/ruiying-gtm-diy.git
git branch -M main
git push -u origin main
```

注意：`node_modules/`、`data/`、`.env`、SQLite 历史文件已经被 `.gitignore` 忽略，不建议上传到 GitHub。

### 第二步：用 Render Blueprint 创建服务和数据库

项目已提供 `render.yaml`，里面包含：

- 一个 Node Web Service：`ruiying-gtm-diy`
- 一个 PostgreSQL 数据库：`ruiying-gtm-postgres`
- Web Service 的 `DATABASE_URL` 会通过 `fromDatabase` 自动引用 PostgreSQL 的 `connectionString`

操作步骤：

1. 打开 <https://render.com/> 并登录。
2. 点击 **New +** → **Blueprint**。
3. 选择刚才上传的 GitHub 仓库。
4. 按 Render 页面提示应用 `render.yaml`。
5. 部署完成后访问健康检查：`https://你的服务名.onrender.com/api/health`。

如果不用 Blueprint，手动创建也可以：先创建 Render PostgreSQL，再创建 Node Web Service，并把数据库的连接串配置到 Web Service 环境变量 `DATABASE_URL`。

### 第三步：Render Web Service 配置

| 配置项 | 值 |
|---|---|
| Runtime | `Node` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

建议配置这些环境变量：

| 变量 | 推荐值 | 说明 |
|---|---|---|
| `NODE_ENV` | `production` | 让服务按生产方式运行 |
| `HOST` | `0.0.0.0` | 公网平台必须监听所有网卡，不能只监听 `127.0.0.1` |
| `DATABASE_URL` | Render PostgreSQL 的 connection string | PostgreSQL 连接串，Blueprint 会自动注入 |
| `PGSSLMODE` | 按数据库要求，可选 `require` | 如果数据库要求 SSL，则开启 SSL 连接 |

不要手动设置 `PORT`，Render 会自动注入端口，代码会读取 `process.env.PORT`。

### 第四步：数据库初始化说明

服务启动时会自动执行 PostgreSQL 初始化：

1. 创建 `meta`、`users`、`entities` 三张表。
2. 写入演示用户。
3. 如果数据版本变化，或实体表为空，会自动重置演示种子数据。
4. `/api/reset` 仍可手动重置演示数据。

健康检查接口：

```text
https://你的服务名.onrender.com/api/health
```

## 2. 本地 PostgreSQL 运行方式

### 方式 A：连接已有 PostgreSQL

```bash
cd /Users/bytedance/ruiying-gtm-diy
npm install
export DATABASE_URL="postgres://用户名:密码@127.0.0.1:5432/ruiying_gtm"
npm start
```

访问：

```text
http://127.0.0.1:8867
```

### 方式 B：使用 PGHOST 等拆分变量

```bash
export PGHOST=127.0.0.1
export PGPORT=5432
export PGDATABASE=ruiying_gtm
export PGUSER=你的用户名
export PGPASSWORD=你的密码
npm start
```

### 方式 C：本地临时 Docker PostgreSQL

如果本机装了 Docker，可以先起一个 PostgreSQL：

```bash
docker run --rm --name ruiying-postgres \
  -e POSTGRES_DB=ruiying_gtm \
  -e POSTGRES_USER=ruiying \
  -e POSTGRES_PASSWORD=ruiying123 \
  -p 5432:5432 \
  postgres:16
```

另开一个终端启动项目：

```bash
cd /Users/bytedance/ruiying-gtm-diy
npm install
DATABASE_URL="postgres://ruiying:ruiying123@127.0.0.1:5432/ruiying_gtm" npm start
```

## 3. Docker 部署方式

项目已提供 `Dockerfile` 和 `.dockerignore`，适合 VPS、Fly.io、Railway 或其他支持容器的平台。

### 本机或 VPS 构建镜像

```bash
cd /Users/bytedance/ruiying-gtm-diy
docker build -t ruiying-gtm-diy .
```

### 直接运行容器

容器不内置 PostgreSQL，需要传入外部数据库连接串：

```bash
docker run --rm -p 8867:8867 \
  -e DATABASE_URL="postgres://用户名:密码@数据库主机:5432/ruiying_gtm" \
  --name ruiying-gtm-diy \
  ruiying-gtm-diy
```

访问：

```text
http://127.0.0.1:8867
```

如果部署到公网 VPS，还需要在云服务器安全组/防火墙放开端口，或用 Nginx 反向代理到 `127.0.0.1:8867`。

## 4. 本地启动脚本

也可以使用本地脚本，它会固定默认监听 `127.0.0.1`，并做一次健康检查。使用前仍需要先设置 PostgreSQL 连接信息：

```bash
export DATABASE_URL="postgres://用户名:密码@127.0.0.1:5432/ruiying_gtm"
npm run local
```

如果需要模拟生产环境监听所有网卡：

```bash
HOST=0.0.0.0 PORT=8867 NODE_ENV=production DATABASE_URL="postgres://用户名:密码@数据库主机:5432/ruiying_gtm" npm start
```

## 5. 环境变量汇总

| 变量 | 本地默认值 | 生产建议 | 说明 |
|---|---|---|---|
| `NODE_ENV` | 空 | `production` | 生产环境标识 |
| `HOST` | `127.0.0.1` | `0.0.0.0` | 监听地址；公网平台必须用 `0.0.0.0` |
| `PORT` | `8867` | 平台自动注入 | 服务端口 |
| `DATABASE_URL` | 无 | Render PostgreSQL 连接串 | 推荐的 PostgreSQL 连接方式 |
| `PGHOST` | 无 | 数据库主机 | 不使用 `DATABASE_URL` 时可配置 |
| `PGPORT` | `5432` | 数据库端口 | 不使用 `DATABASE_URL` 时可配置 |
| `PGDATABASE` | 无 | 数据库名 | 不使用 `DATABASE_URL` 时可配置 |
| `PGUSER` | 无 | 数据库用户 | 不使用 `DATABASE_URL` 时可配置 |
| `PGPASSWORD` | 无 | 数据库密码 | 不使用 `DATABASE_URL` 时可配置 |
| `PGSSLMODE` | 无 | 视数据库要求设置 `require` | 开启 PostgreSQL SSL 连接 |

## 6. 当前部署文件

- `render.yaml`：Render Blueprint，创建 Web Service 和 PostgreSQL，并把 `DATABASE_URL` 注入服务。
- `Dockerfile`：容器镜像构建文件，不再安装 `better-sqlite3` 编译工具链。
- `.dockerignore`：避免把 `node_modules`、本地数据、日志、`.env` 等打进镜像。
