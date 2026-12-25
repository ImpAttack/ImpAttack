/* The 3D camera is on for new players. Tests of the normal view load this first: every page they open starts with the camera switched off, unless the test switches it on itself. */
const { chromium } = require('../server/node_modules/playwright'), launch = chromium.launch;
const off = () => { try { if (localStorage.getItem('impCam3') === null) localStorage.setItem('impCam3', '0'); } catch (e) { } };
chromium.launch = async function () {
  const b = await launch.apply(this, arguments), nc = b.newContext;
  b.newContext = async function () { const c = await nc.apply(this, arguments); await c.addInitScript(off); return c; };
  b.newPage = async function (o) { return (await b.newContext(o)).newPage(); };
  return b;
};
