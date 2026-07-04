#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-8867}"
HOST="${HOST:-127.0.0.1}"
LOG_DIR="$ROOT/logs"
LOG_FILE="$LOG_DIR/server.log"
PID_FILE="$LOG_DIR/server.pid"

mkdir -p "$LOG_DIR"

cd "$ROOT"

if [ ! -d node_modules ]; then
  echo "[睿赢] 检测到 node_modules 不存在，开始 npm install ..."
  npm install
fi

if [ -z "${DATABASE_URL:-}" ] && { [ -z "${PGHOST:-}" ] || [ -z "${PGDATABASE:-}" ] || [ -z "${PGUSER:-}" ]; }; then
  echo "[睿赢] 缺少 PostgreSQL 连接信息：请先设置 DATABASE_URL，或设置 PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD。"
  exit 1
fi

if command -v lsof >/dev/null 2>&1; then
  OLD_PIDS="$(lsof -ti tcp:"$PORT" 2>/dev/null || true)"
  if [ -n "$OLD_PIDS" ]; then
    echo "[睿赢] 端口 $PORT 已被占用，清理旧进程：$OLD_PIDS"
    kill $OLD_PIDS 2>/dev/null || true
    sleep 1
  fi
fi

echo "[睿赢] 启动服务：http://$HOST:$PORT"
PORT="$PORT" HOST="$HOST" nohup npm start > "$LOG_FILE" 2>&1 &
PID="$!"
printf '%s\n' "$PID" > "$PID_FILE"

sleep 2

if ! kill -0 "$PID" 2>/dev/null; then
  echo "[睿赢] 服务启动失败，日志如下："
  tail -80 "$LOG_FILE" || true
  exit 1
fi

node - <<'NODE'
const http = require('http');
const port = Number(process.env.PORT || 8867);
const host = process.env.HOST || '127.0.0.1';
const req = http.get({ host, port, path: '/api/health', timeout: 3000 }, (res) => {
  let body = '';
  res.on('data', (chunk) => body += chunk);
  res.on('end', () => {
    if (res.statusCode !== 200) {
      console.error(`[睿赢] 健康检查失败：HTTP ${res.statusCode} ${body}`);
      process.exit(1);
    }
    console.log(`[睿赢] 服务已就绪：http://${host}:${port}`);
    console.log(`[睿赢] 健康检查：${body}`);
  });
});
req.on('timeout', () => {
  req.destroy(new Error('health check timeout'));
});
req.on('error', (err) => {
  console.error(`[睿赢] 健康检查失败：${err.message}`);
  process.exit(1);
});
NODE

echo "[睿赢] 日志：$LOG_FILE"
echo "[睿赢] PID：$(cat "$PID_FILE")"
