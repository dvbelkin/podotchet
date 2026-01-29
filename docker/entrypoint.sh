#!/bin/sh
set -e

MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-rootpass}"
MYSQL_DB="${MYSQL_DB:-cost_portal}"
MYSQL_USER="${MYSQL_USER:-cost_app}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-cost_pass}"

# Ensure SPA files are in nginx web root
if [ -d /app/frontend/dist ]; then
  rm -rf /usr/share/nginx/html/*
  cp -r /app/frontend/dist/* /usr/share/nginx/html/
fi

mkdir -p /var/run/mysqld
chown -R mysql:mysql /var/run/mysqld /var/lib/mysql

if [ ! -d /var/lib/mysql/mysql ]; then
  echo "Initializing MySQL data directory"
  mysqld --initialize-insecure --user=mysql --datadir=/var/lib/mysql
fi

# Start mysqld for init/migrations
mysqld --user=mysql --datadir=/var/lib/mysql --socket=/var/run/mysqld/mysqld.sock --bind-address=0.0.0.0 &
MYSQL_PID=$!

# Wait for MySQL
for i in $(seq 1 30); do
  if mysqladmin ping -uroot --socket=/var/run/mysqld/mysqld.sock >/dev/null 2>&1; then
    break
  fi
  if mysqladmin ping -uroot -p"${MYSQL_ROOT_PASSWORD}" --socket=/var/run/mysqld/mysqld.sock >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

if ! mysqladmin ping -uroot --socket=/var/run/mysqld/mysqld.sock >/dev/null 2>&1 && \
   ! mysqladmin ping -uroot -p"${MYSQL_ROOT_PASSWORD}" --socket=/var/run/mysqld/mysqld.sock >/dev/null 2>&1; then
  echo \"MySQL did not become ready\" >&2
  exit 1
fi

MYSQL_SOCKET="/var/run/mysqld/mysqld.sock"

mysql_exec() {
  mysql --protocol=socket -uroot --socket="${MYSQL_SOCKET}" "$@"
}

mysql_exec_pw() {
  mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" --socket="${MYSQL_SOCKET}" "$@"
}

mysql_exec_maint() {
  mysql --defaults-file=/etc/mysql/debian.cnf --protocol=socket --socket="${MYSQL_SOCKET}" "$@"
}

MYSQL_AUTH="none"
if mysql_exec -e "SELECT 1" >/dev/null 2>&1; then
  MYSQL_AUTH="nopass"
elif [ -n "${MYSQL_ROOT_PASSWORD:-}" ] && mysql_exec_pw -e "SELECT 1" >/dev/null 2>&1; then
  MYSQL_AUTH="pass"
elif [ -f /etc/mysql/debian.cnf ] && mysql_exec_maint -e "SELECT 1" >/dev/null 2>&1; then
  MYSQL_AUTH="maint"
else
  echo "Cannot authenticate to MariaDB as root. Check MYSQL_ROOT_PASSWORD or remove volume /var/lib/mysql." >&2
  exit 1
fi

if [ ! -f /var/lib/mysql/.duble_initialized ]; then
  echo "Running initial MySQL setup"
  if [ "${MYSQL_AUTH}" = "nopass" ]; then
    mysql_exec <<SQL
CREATE DATABASE IF NOT EXISTS ${MYSQL_DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${MYSQL_USER}'@'%' IDENTIFIED BY '${MYSQL_PASSWORD}';
GRANT ALL PRIVILEGES ON ${MYSQL_DB}.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
  elif [ "${MYSQL_AUTH}" = "pass" ]; then
    mysql_exec_pw <<SQL
CREATE DATABASE IF NOT EXISTS ${MYSQL_DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${MYSQL_USER}'@'%' IDENTIFIED BY '${MYSQL_PASSWORD}';
GRANT ALL PRIVILEGES ON ${MYSQL_DB}.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
  else
    mysql_exec_maint <<SQL
CREATE DATABASE IF NOT EXISTS ${MYSQL_DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${MYSQL_USER}'@'%' IDENTIFIED BY '${MYSQL_PASSWORD}';
GRANT ALL PRIVILEGES ON ${MYSQL_DB}.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
  fi
  touch /var/lib/mysql/.duble_initialized
fi

# Run migrations
export MYSQL_HOST=127.0.0.1
export MYSQL_PORT=3306
export MYSQL_DB
export MYSQL_USER
export MYSQL_PASSWORD

node /app/backend/dist/migrate.js

# Seed admin if requested
if [ -n "${ADMIN_USER:-}" ] && [ -n "${ADMIN_PASS:-}" ]; then
  node /app/backend/dist/seed_admin.js
fi

exec /usr/bin/supervisord -c /etc/supervisor/conf.d/supervisord.conf
