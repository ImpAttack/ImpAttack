#!/usr/bin/env bash
# One-time setup for an Ubuntu 22.04 / 24.04 server. Run as root:  bash setup.sh play.impattack.com
# Safe to run again. Needs internet access on the server.
set -euo pipefail
DOMAIN="${1:-play.impattack.com}"
REPO="${REPO:-https://github.com/ImpAttack/ImpAttack.git}"
[ "$(id -u)" = 0 ] || { echo "Run as root (sudo -i)."; exit 1; }

echo "== 1/6 packages"
apt-get update -y
apt-get install -y curl git ufw ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https

echo "== 2/6 Node.js 22"
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "== 3/6 Caddy (HTTPS)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi

echo "== 4/6 game files and server"
id impattack >/dev/null 2>&1 || useradd --system --create-home --home-dir /opt/impattack --shell /usr/sbin/nologin impattack
mkdir -p /opt/impattack
git config --global --get-all safe.directory | grep -qx /opt/impattack/site || git config --global --add safe.directory /opt/impattack/site # folder is owned by impattack, git runs as root
if [ -d /opt/impattack/site/.git ]; then git -C /opt/impattack/site pull --ff-only; else git clone "$REPO" /opt/impattack/site; fi
chown -R impattack:impattack /opt/impattack
cd /opt/impattack/site/server
sudo -u impattack npm install --omit=dev
mkdir -p /opt/impattack/browsers /opt/impattack/data && chown impattack:impattack /opt/impattack/browsers /opt/impattack/data
sudo -u impattack env PLAYWRIGHT_BROWSERS_PATH=/opt/impattack/browsers npx playwright install chromium
# system libraries chromium needs
env PLAYWRIGHT_BROWSERS_PATH=/opt/impattack/browsers npx playwright install-deps chromium
# price table the account system checks purchases against (re-made on every update)
sudo -u impattack env PLAYWRIGHT_BROWSERS_PATH=/opt/impattack/browsers node mkecon.js

echo "== 5/6 settings"
if [ ! -f /etc/impattack.env ]; then
  cat > /etc/impattack.env <<ENV
PORT=8080
GAME_DIR=/opt/impattack/site
HOST_KEY=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)
MAX_ROOMS=4
DATA_DIR=/opt/impattack/data
START_CASH=1000
ALLOW_ORIGINS=https://impattack.com,https://www.impattack.com,https://${DOMAIN}
ENV
  chmod 600 /etc/impattack.env
fi
# nightly backup of the accounts database (keeps 14 days)
cat > /etc/cron.daily/impattack-backup <<'CRON'
#!/bin/sh
cd /opt/impattack/site/server && set -a && . /etc/impattack.env && set +a && su -s /bin/sh impattack -c 'node backup.js' >/dev/null 2>&1
CRON
chmod +x /etc/cron.daily/impattack-backup
grep -q '^DATA_DIR=' /etc/impattack.env || printf 'DATA_DIR=/opt/impattack/data\nSTART_CASH=1000\n' >> /etc/impattack.env
cp /opt/impattack/site/server/impattack.service /etc/systemd/system/impattack.service
sed "s/play.impattack.com/${DOMAIN}/" /opt/impattack/site/server/Caddyfile > /etc/caddy/Caddyfile
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null

echo "== 6/6 start"
systemctl daemon-reload
systemctl enable --now impattack
systemctl restart caddy
sleep 3
curl -s http://127.0.0.1:8080/health && echo
echo "Done. Open https://${DOMAIN}/health in a browser (the DNS record for ${DOMAIN} must point at this server)."
