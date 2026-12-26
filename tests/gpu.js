/* The game is drawn in 3D only: every browser a test opens uses the graphics card, or it would be drawn by the processor, far too slowly. */
const { chromium } = require('../server/node_modules/playwright'), launch = chromium.launch;
chromium.launch = function (o) {
  o = Object.assign({}, o); const a = (o.args || []).slice(); if (!a.some(x => /use-(gl|angle)|disable-3d|disable-gpu/.test(x))) a.push(process.platform == 'win32' ? '--use-angle=d3d11' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-gpu', '--ignore-gpu-blocklist');
  o.args = a; return launch.call(this, o);
};
