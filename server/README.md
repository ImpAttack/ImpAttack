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
- Local testing: `GAME_DIR=/path/to/game PORT=8130 node server.js` (needs `npm install`, and Chromium from `npx playwright install chromium`, or set `CHROME_PATH` to an installed Chrome).

## Accounts and public rooms

- Players make an account in the game (Online play, Open the server lobby, Create account): a name and a password. An email is optional, only for password recovery (below).
- Accounts, money and items live in one file, `/opt/impattack/data/impattack.db`. A copy is made every night in `/opt/impattack/data/backups` (14 kept).
- Only the server changes money and items. Purchases are checked against `econ.json` (prices and limits, made from the game by `mkecon.js`; `update.sh` remakes it every update). Match earnings come from matches the server ran itself, including Solo vs bots, so they cannot be faked.
- Your lair (traps and districts) is part of the account too: the server checks every placement, refund and the limits (4 traps, one ward).
- Public rooms need an account. Private rooms by code still work for guests.

Admin (run on the server, from `/opt/impattack/site/server`, as the `impattack` user, with `set -a; . /etc/impattack.env; set +a` first so it finds the data folder):

    sudo -u impattack bash -c 'set -a; . /etc/impattack.env; set +a; node admin.js list'
    ... node admin.js password <name> <newpassword>   (a forgotten password is reset here)
    ... node admin.js email <name> [off]   (shows the recovery email shortened, or removes it)
    ... node admin.js ban <name>   /   unban <name>
    ... node admin.js offline <name> on|off   (offline test play: only the owner's account and the ones approved here)
    ... node admin.js give <name> <amount>

Back up `/opt/impattack/data` somewhere off the server now and then: if the server is lost, so are the accounts.

## Password recovery by email
Off until the mail service is set up. Nothing about email shows in the game before that.
1. Make an account at Resend (or Brevo) and add the domain impattack.com there. It lists a few DNS records: add them where the domain is managed, and wait until the service says "verified".
2. Make a key there that may only send. Put these lines in `/etc/impattack.env` on the server (never in the repository or a chat), then `systemctl restart impattack`:
   `MAIL_KEY=the key`, `MAIL_FROM=noreply@impattack.com`, `MAIL_KIND=resend` (or `brevo`), `MAIL_DAY=90` (most emails in a day: keep it under the limit of the plan).
3. Try it: Settings, Password recovery.

An address is stored in the accounts file only after it was confirmed, is never part of the profile that matches and other players get, and is deleted when its owner removes it (the nightly copies forget it after 14 days).

## Automatic updates
The live server follows the GitHub branch `live` (not `main`). Every 5 minutes a cron job (`autoupdate.sh`) checks whether `live` moved and, if no match is running, runs `update.sh`. Log: `/var/log/impattack-update.log`. To release a change: move `live` to the commit you want (`git push origin main:live`). To roll back: point `live` at an older commit.
