#!/usr/bin/env bash
# Runs from cron every 5 minutes. Updates the server when the 'live' branch on GitHub has moved and nobody is in a match.
set -u
cd /opt/impattack/site || exit 0
git config --global --add safe.directory /opt/impattack/site 2>/dev/null || true
git fetch -q origin live || exit 0
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/live)" ] && exit 0
PORT=$(grep -s '^PORT=' /etc/impattack.env | cut -d= -f2); PORT=${PORT:-8080}
R=$(curl -s -m 5 "http://127.0.0.1:$PORT/health" | grep -o '"rooms":[0-9]*' | cut -d: -f2)
[ "${R:-1}" = "0" ] || exit 0
echo "$(date -u +%FT%TZ) updating to $(git rev-parse --short origin/live)" >> /var/log/impattack-update.log
bash /opt/impattack/site/server/update.sh >> /var/log/impattack-update.log 2>&1
