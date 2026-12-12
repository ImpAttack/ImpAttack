#!/usr/bin/env bash
# Update the game files and server after you push changes to GitHub. Run as root:  bash /opt/impattack/site/server/update.sh
set -euo pipefail
git -C /opt/impattack/site pull --ff-only
chown -R impattack:impattack /opt/impattack/site
(cd /opt/impattack/site/server && sudo -u impattack npm install --omit=dev)
(cd /opt/impattack/site/server && sudo -u impattack env PLAYWRIGHT_BROWSERS_PATH=/opt/impattack/browsers node mkecon.js)
grep -q '^DATA_DIR=' /etc/impattack.env || printf 'DATA_DIR=/opt/impattack/data\nSTART_CASH=1000\n' >> /etc/impattack.env
mkdir -p /opt/impattack/data && chown impattack:impattack /opt/impattack/data
systemctl restart impattack
echo "Updated. Players in a running match are disconnected, so do this when nobody is playing."
