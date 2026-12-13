#!/usr/bin/env bash
# Update the game files and server after you push changes to GitHub. Run as root:  bash /opt/impattack/site/server/update.sh
set -euo pipefail
git config --global --add safe.directory /opt/impattack/site 2>/dev/null || true
# the live server follows the 'live' branch: changes reach players only when that branch is moved
git -C /opt/impattack/site fetch -q origin live
git -C /opt/impattack/site checkout -q -B live origin/live
chown -R impattack:impattack /opt/impattack/site
(cd /opt/impattack/site/server && sudo -u impattack npm install --omit=dev)
(cd /opt/impattack/site/server && sudo -u impattack env PLAYWRIGHT_BROWSERS_PATH=/opt/impattack/browsers node mkecon.js)
grep -q '^DATA_DIR=' /etc/impattack.env || printf 'DATA_DIR=/opt/impattack/data\nSTART_CASH=1000\n' >> /etc/impattack.env
mkdir -p /opt/impattack/data && chown impattack:impattack /opt/impattack/data
systemctl restart impattack
# automatic updates: every 5 minutes, if the live branch moved and no match is running
printf '*/5 * * * * root bash /opt/impattack/site/server/autoupdate.sh\n' > /etc/cron.d/impattack-auto
chmod 644 /etc/cron.d/impattack-auto
echo "Updated. Players in a running match are disconnected, so do this when nobody is playing."
