/* Daily copy of the accounts database (keeps 14). Run by cron: node backup.js */
const path = require('path'), fs = require('fs'); const A = require('./accounts');
const dir = process.env.BACKUP_DIR || path.join(A.DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
const f = path.join(dir, 'impattack-' + new Date().toISOString().slice(0, 10) + '.db'); try { fs.unlinkSync(f); } catch (e) {}
A.db.exec("VACUUM INTO '" + f.replace(/'/g, "''") + "'"); console.log('backup', f);
for (const o of fs.readdirSync(dir).filter(x => /^impattack-.*\.db$/.test(x)).sort().slice(0, -14)) fs.unlinkSync(path.join(dir, o));
