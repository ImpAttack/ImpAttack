#!/usr/bin/env bash
# Update the game files and server after you push changes to GitHub. Run as root:  bash /opt/impattack/site/server/update.sh
set -euo pipefail
# The folder belongs to the impattack user but this runs as root: tell Git that is fine, or it stops with "dubious ownership".
git config --global --get-all safe.directory | grep -qx /opt/impattack/site || git config --global --add safe.directory /opt/impattack/site
git -C /opt/impattack/site pull --ff-only
chown -R impattack:impattack /opt/impattack/site
(cd /opt/impattack/site/server && sudo -u impattack npm install --omit=dev)
(cd /opt/impattack/site/server && sudo -u impattack env PLAYWRIGHT_BROWSERS_PATH=/opt/impattack/browsers node mkecon.js)
grep -q '^DATA_DIR=' /etc/impattack.env || printf 'DATA_DIR=/opt/impattack/data\nSTART_CASH=1000\n' >> /etc/impattack.env
mkdir -p /opt/impattack/data && chown impattack:impattack /opt/impattack/data
systemctl restart impattack
echo "Updated. Players in a running match are disconnected, so do this when nobody is playing."
