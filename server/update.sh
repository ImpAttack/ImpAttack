#!/usr/bin/env bash
# Update the game files and server after you push changes to GitHub. Run as root:  bash /opt/impattack/site/server/update.sh
set -euo pipefail
git -C /opt/impattack/site pull --ff-only
chown -R impattack:impattack /opt/impattack/site
(cd /opt/impattack/site/server && sudo -u impattack npm install --omit=dev)
systemctl restart impattack
echo "Updated. Players in a running match are disconnected, so do this when nobody is playing."
