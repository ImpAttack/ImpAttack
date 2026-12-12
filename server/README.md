# Imp Attack match server

One small server that runs online matches. Players create or join a room by a 4-letter code. For every room the server starts a hidden browser page that runs the game as the match host, and passes players' controls in and the game's state out. Nobody's own computer is the host.

## What you need
- A Linux server (Ubuntu 22.04 or 24.04) with at least 4 GB RAM and a public IP. Plan: OVHcloud US VPS-1, Hillsboro (West).
- Your domain impattack.com (Namecheap), to add one DNS record.

## Steps (about 20 minutes)
1. **Order the server.** On us.ovhcloud.com choose VPS, the VPS-1 plan (2 vCores, 4 GB), datacenter **Hillsboro**, system **Ubuntu 24.04**. OVH emails you the server's IP address and a login (usually the user `ubuntu`).
2. **Point a name at it.** Namecheap, Domain List, Manage impattack.com, Advanced DNS, Add New Record: Type `A Record`, Host `play`, Value = the server's IP, TTL Automatic.
3. **Log in** from a terminal: `ssh ubuntu@THE.IP.ADDRESS`, then become root with `sudo -i`.
4. **Run the setup** (copy and paste both lines):
   ```
   curl -fsSL https://raw.githubusercontent.com/ImpAttack/ImpAttack/main/server/setup.sh -o setup.sh
   bash setup.sh play.impattack.com
   ```
5. **Check it:** open https://play.impattack.com/health in a browser. You should see `{"ok":true,"rooms":0}`. (If the HTTPS certificate is not ready, wait two minutes: DNS needs a moment.)
6. **Try it:** on impattack.com press Online play, Create a room. The first room takes about 10 seconds. Give the 4-letter code to a friend.

## Updating after you change the game
Push the change to GitHub, wait a minute for the site to update, then on the server (as root): `bash /opt/impattack/site/server/update.sh`. Do it when nobody is playing: it disconnects running matches.

## Look at it
- Live log: `journalctl -u impattack -f`
- Restart: `systemctl restart impattack`
- Settings (max rooms, allowed sites): `/etc/impattack.env`, then restart.

## Notes
- Memory: the first room uses about 0.9 GB, each extra room roughly 0.3 to 0.45 GB (measured on a test machine). `MAX_ROOMS=4` fits a 4 GB server. Raise it only on a bigger server.
- A second region later: order another server in the East, run the same setup with another name (for example `playeast.impattack.com`), and add it to the game's region list.
- Not yet included: accounts. Money and items are still kept on each player's own device, and the server tells each player what they earned. Rankings and public lobbies need accounts first.
- Local testing: `GAME_DIR=/path/to/game PORT=8130 node server.js` (needs `npm install`, and Chromium from `npx playwright install chromium`).
