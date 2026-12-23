/* THIRD-PERSON TEST (only loaded with ?tp=1 in the address).
   The match itself is the normal game: same map, digging, bombs, bots and rules. This file draws it in 3D from behind your imp, turns the keys to where you look,
   and lets you kick a bomb exactly where the crosshair points. Bombs only: no other weapons, for you or the bots.
   World units: 1 = one tile, x = tile x, z = tile y, y = up. */
/* two views: 'tp' behind the imp, 'top' high above like the normal game, but it turns all the way round (hp = tilt, hd = height) */
var TP = { view: 'tp', hp: 1, hd: 12.5, mx: 0, my: 0, turn: 0, ft: 0, fn: 0, fps: 0, on: false, g: null, yaw: 0, pitch: .3, dist: 3, cam: null, lock: false, free: false, shake: 0, part: [], look: null, dots: [] };
(function () {
  const WH = 1.6, IS = .6, FOV = 64 * Math.PI / 180, KV = 13, BR = .2, FAR = 21, CH = 3.7, LOW = matchMedia('(pointer:coarse)').matches, NL = LOW ? 4 : 8, CK = 12; /* LOW: a phone or tablet, drawn with fewer lights and no fine grain */
  TP.tc = LOW; TP.R = { x: 0, y: 0, w: innerWidth, h: innerHeight };
  const top = () => TP.view == 'top', HS = () => top() ? .62 : 1; /* walls are drawn lower from above, so they hide less */
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, me = () => G && G.ps && G.ps[0], live = () => TP.on && G && TP.g === G;
  const posOf = p => [p.rx === undefined ? p.x : p.rx, p.ry === undefined ? p.y : p.ry];
  const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || G.grid[y][x] !== 0;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 - .5; };

  /* ---------- graphics card setup ---------- */
  let glc = null, gl = null, PW, PI_, PS, TX = {}, CHK = {}, roof = null, old = null, IMP = {}, bufS, bufB, dec, decT = 0, decO = [0, 0], sph;
  const LIGHT = 'uniform float uF0;uniform vec3 uEye;uniform vec4 uLP[' + NL + '];uniform vec3 uLC[' + NL + '];const vec3 FOG=vec3(.060,.046,.070);'
    + 'vec3 lit(vec3 c,vec3 n,vec3 p,float sh){vec3 l=vec3(.66,.60,.64)*(.75+.25*n.y)+vec3(.42,.37,.32)*max(dot(n,vec3(-.42,.78,.46)),0.0);l*=sh;for(int i=0;i<' + NL + ';i++){vec3 d=uLP[i].xyz-p;float r=length(d);float a=max(0.0,1.0-r/uLP[i].w);l+=uLC[i]*a*a*(.35+.65*max(dot(n,d/max(r,.001)),0.0))*mix(1.0,sh,.5);}'
    + 'float f=clamp((distance(p,uEye)-uF0-8.0)/' + (FAR - 5).toFixed(1) + ',0.0,1.0);return mix(c*l,FOG,f*f*(3.0-2.0*f));}';
  const VSW = 'attribute vec3 aP;attribute vec2 aU;attribute vec3 aN;attribute float aS;uniform mat4 uVP;uniform float uHs;varying vec2 vU;varying vec3 vN;varying vec3 vP;varying float vS;void main(){vU=aU;vN=aN;vP=vec3(aP.x,aP.y*uHs,aP.z);vS=aS;gl_Position=uVP*vec4(vP,1.0);}';
  const FSW = 'precision highp float;varying vec2 vU;varying vec3 vN;varying vec3 vP;varying float vS;uniform sampler2D uT;uniform sampler2D uD;uniform vec3 uDO;uniform float uK;uniform vec3 uTint;' + LIGHT
    + (LOW ? '' : 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}')
    /* the game's textures are 40 px a tile: fine grain is added so they hold up close to the camera */
    + 'void main(){vec3 c=texture2D(uT,vU).rgb*uTint;' + (LOW ? '' : 'if(uK>.5){float d=distance(vP,uEye),g=(ns(vP*13.0)*.5+ns(vP*31.0)*.32+ns(vP*70.0)*.18);c*=mix(.62+.80*g,1.02,clamp(d/14.0,0.0,1.0));}')
    + 'if(uK>1.5){vec2 q=(vP.xz-uDO.xy)/uDO.z;if(q.x>0.0&&q.y>0.0&&q.x<1.0&&q.y<1.0){vec4 e=texture2D(uD,q);c=c*(1.0-e.a)+e.rgb;}}gl_FragColor=vec4(lit(c,normalize(vN),vP,vS),1.0);}';
  const VSI = 'attribute vec3 aP;attribute vec2 aU;attribute vec4 aJ;attribute vec4 aW;uniform vec4 uB[96];uniform mat4 uVP;uniform vec4 uM;uniform float uSc;varying vec2 vU;varying vec3 vP;varying vec3 vC0;varying vec3 vC1;varying vec3 vC2;'
    + 'vec3 rt(vec3 v){return vec3(v.x*uM.w+v.z*uM.z,v.y,-v.x*uM.z+v.z*uM.w);}uniform float uY;void main(){vec4 p=vec4(aP*(1.0/16384.0),1.0);int j0=int(aJ.x)*3;int j1=int(aJ.y)*3;int j2=int(aJ.z)*3;int j3=int(aJ.w)*3;'
    + 'vec4 r0=aW.x*uB[j0]+aW.y*uB[j1]+aW.z*uB[j2]+aW.w*uB[j3];vec4 r1=aW.x*uB[j0+1]+aW.y*uB[j1+1]+aW.z*uB[j2+1]+aW.w*uB[j3+1];vec4 r2=aW.x*uB[j0+2]+aW.y*uB[j1+2]+aW.z*uB[j2+2]+aW.w*uB[j3+2];'
    + 'vec3 v=rt(vec3(dot(r0,p),dot(r1,p)+.95,dot(r2,p)))*uSc;vP=vec3(v.x+uM.x,v.y+uY,v.z+uM.y);gl_Position=uVP*vec4(vP,1.0);vC0=rt(vec3(r0.x,r1.x,r2.x));vC1=rt(vec3(r0.y,r1.y,r2.y));vC2=rt(vec3(r0.z,r1.z,r2.z));vU=aU;}';
  const FSI = 'precision highp float;varying vec2 vU;varying vec3 vP;varying vec3 vC0;varying vec3 vC1;varying vec3 vC2;uniform sampler2D uCol;uniform sampler2D uNrm;uniform vec4 uFl;' + LIGHT
    + 'void main(){vec3 c=texture2D(uCol,vU).rgb*1.25;vec3 o=texture2D(uNrm,vU).rgb*2.0-1.0;vec3 n=normalize(vC0*o.x+vC1*o.y+vC2*o.z);vec3 q=lit(c,n,vP,1.0);float rim=pow(1.0-max(dot(n,normalize(uEye-vP)),0.0),3.0);q+=c*rim*.35;gl_FragColor=vec4(mix(q,uFl.rgb,uFl.a),1.0);}';
  const VSS = 'attribute vec3 aP;attribute vec2 aU;attribute vec4 aC;uniform mat4 uVP;varying vec2 vU;varying vec4 vC;varying vec3 vP;void main(){vU=aU;vC=aC;vP=aP;gl_Position=uVP*vec4(aP,1.0);}';
  const FSS = 'precision mediump float;varying vec2 vU;varying vec4 vC;varying vec3 vP;uniform sampler2D uT;uniform vec3 uEye;uniform float uF0;void main(){vec4 c=texture2D(uT,vU);float f=1.0-clamp((distance(vP,uEye)-uF0-8.0)/' + (FAR - 9).toFixed(1) + ',0.0,1.0);c*=vC.a*f;c.rgb*=vC.rgb;if(c.a<.004&&c.r+c.g+c.b<.01)discard;gl_FragColor=c;}';
  function prog(v, f) {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error('tp shader ' + gl.getShaderInfoLog(x)); return x; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('tp link ' + gl.getProgramInfoLog(p));
    const o = { p, u: {}, a: {} }; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; o.u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i--;) { const n = gl.getActiveAttrib(p, i).name; o.a[n] = gl.getAttribLocation(p, n); } return o;
  }
  function init() {
    if (gl) return true; glc = document.createElement('canvas'); glc.id = 'tpc'; glc.style.cssText = 'position:fixed;left:0;top:0;z-index:0;display:none;max-width:none;border:0;border-radius:0;margin:0'; cv.parentNode.insertBefore(glc, cv);
    gl = glc.getContext('webgl', { alpha: false, antialias: true }); if (!gl) return false;
    PW = prog(VSW, FSW); PI_ = prog(VSI, FSI); PS = prog(VSS, FSS); bufS = gl.createBuffer(); bufB = gl.createBuffer(); dec = mk(DX, DX); sph = LOW ? sphere(12, 8) : sphere(18, 12); gl.enable(gl.DEPTH_TEST); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    glc.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); }); return true;
  }
  /* a canvas or picture as a texture. rep = tiles endlessly (needs a power-of-two size, so it is redrawn at 512) */
  function tex(key, src, rep, live_) {
    let t = TX[key]; if (t && !live_) return t; const nu = !t; if (nu) t = TX[key] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); let s = src;
    if (rep) { const c = mk(512, 512); c[1].imageSmoothingQuality = 'high'; c[1].drawImage(src, 0, 0, 512, 512); s = c[0]; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
    if (nu) { const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, rep ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); const an = rep && gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
    if (rep) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  const cvs = {}, art = (k, w, h, fn) => { if (!cvs[k]) { const c = mk(w, h); fn(c[1]); cvs[k] = c[0]; } return tex(k, cvs[k]); };
  const white = () => art('white', 4, 4, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 4, 4); });
  const glow = () => art('glow', 128, 128, q => { const r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); });
  const beam = () => art('beam', 64, 256, q => { const r = q.createLinearGradient(0, 0, 64, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 256); q.globalCompositeOperation = 'destination-in'; const v = q.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); q.fillStyle = v; q.fillRect(0, 0, 64, 256); });
  const ring = () => art('ring', 128, 128, q => { q.strokeStyle = '#fff'; q.lineWidth = 9; q.beginPath(); q.arc(64, 64, 54, 0, 7); q.stroke(); });
  const blob = () => art('blob', 64, 64, q => { const r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.65)'); r.addColorStop(.6, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); });

  /* ---------- the cave: floor, walls and wall tops, built again when a tile changes ---------- */
  function matOf(x, y) { const c = G.grid[y][x]; return c == 4 ? 'l' + G.own[y][x] : c == 1 ? 'b' : c == 2 ? 'd' : c == 6 ? 'g' : 's'; }
  function matTex(k) {
    if (k == 'f') return [tex('floor' + FLOORSTYLE + '_' + FLOORPAL, FLOORTEX, 1), [1.25, 1.25, 1.25], 8]; if (k == 'd') return [tex('dirt', DIRTTEX, 1), [1.12, 1.1, 1.05], 8]; if (k == 's') return [tex('stone', STONETEX, 1), [1.25, 1.25, 1.3], 8]; if (k == 'r') return [tex('stone', STONETEX, 1), [1.05, .92, .92], 8]; if (k == 'b') return [tex('stone', STONETEX, 1), [.5, .5, .56], 8];
    if (k == 'g') { if (!cvs.gold) { const c = mk(512, 512); c[1].imageSmoothingQuality = 'high'; for (let j = 0; j < 2; j++)for (let i = 0; i < 2; i++) { c[1].drawImage(STONETEX, i * 80, j * 80, 80, 80, i * 256, j * 256, 256, 256); c[1].drawImage(GOLDV[(i + j) % 2], i * 256, j * 256, 256, 256); } cvs.gold = c[0]; } return [tex('gold', cvs.gold, 1), [1.35, 1.3, 1.2], 2]; }
    const o = +k.slice(1), s = LWS[o], t = (s && lwTex(s)) || STONETEX; return [tex('lw' + (t === STONETEX ? 'st' : s), t, 1), [1.3, 1.3, 1.3], 8];
  }
  function build() {
    /* the map is cut in pieces of 12 x 12 tiles; digging a tile only builds the piece it is in again (and the next one, if it is on the edge) */
    const dirty = new Set(), fresh = !old || old.g !== G, cid = (x, y) => clamp(Math.floor(x / CK), 0, Math.ceil(W / CK) - 1) + ',' + clamp(Math.floor(y / CK), 0, Math.ceil(H / CK) - 1);
    if (fresh) { for (const c in CHK) drop(CHK[c]); CHK = {}; old = { g: G, a: G.grid.map(r => r.slice()), o: G.own.map(r => r.slice()) }; for (let y = 0; y < H; y += CK)for (let x = 0; x < W; x += CK) dirty.add(cid(x, y)); }
    else for (let y = 0; y < H; y++) { const r = G.grid[y], o = G.own[y], a = old.a[y], b = old.o[y]; for (let x = 0; x < W; x++)if (r[x] !== a[x] || o[x] !== b[x]) { if (a[x] > 1 && r[x] === 0) debris(x, y, a[x]); a[x] = r[x]; b[x] = o[x]; for (let j = -1; j < 2; j++)for (let i = -1; i < 2; i++)dirty.add(cid(x + i, y + j)); } }
    if (!dirty.size) return; let B = {}; const add = k => B[k] || (B[k] = []);
    const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 1 : G.grid[y][x];
    /* rock corners are pushed about a little so the walls look dug, not cut; lair walls and the map edge stay straight */
    const straight = (cx, cy) => { for (const [a, b] of [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]]) { const c = at(a, b); if (c == 1 || c == 4) return true; } return false; };
    const corner = (cx, cy, l) => { const j = straight(cx, cy) ? 0 : l == 1 ? .2 : .13; return [cx - .5 + hash(cx, cy, l * 2 + 1) * j, l == 2 ? WH + (j ? hash(cx, cy, 9) * .16 : 0) : l == 1 ? WH * .52 : 0, cy - .5 + hash(cx, cy, l * 2 + 2) * j]; };
    const quad = (o, a, b, c, d, ua, ub, uc, ud, sa, sb, sc, sd) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); const v = (p, u, s) => o.push(p[0], p[1], p[2], u[0], u[1], n[0], n[1], n[2], s); v(a, ua, sa); v(b, ub, sb); v(c, uc, sc); v(a, ua, sa); v(c, uc, sc); v(d, ud, sd); };
    const ao = (cx, cy) => { let n = 0; for (const [a, b] of [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]]) if (at(a, b) !== 0) n++; return 1 - .17 * Math.min(3, n); };
    for (const id of dirty) { B = {}; const F = add('f'), [ci, cj] = id.split(',').map(Number); for (let y = cj * CK; y < Math.min(H, (cj + 1) * CK); y++)for (let x = ci * CK; x < Math.min(W, (ci + 1) * CK); x++) {
      const c = G.grid[y][x], near = c === 0 || at(x - 1, y) === 0 || at(x + 1, y) === 0 || at(x, y - 1) === 0 || at(x, y + 1) === 0;
      if (near) { const P = (a, b) => [a - .5, 0, b - .5], U = (a, b) => [a / 8, b / 8]; quad(F, P(x, y), P(x, y + 1), P(x + 1, y + 1), P(x + 1, y), U(x, y), U(x, y + 1), U(x + 1, y + 1), U(x + 1, y), ao(x, y), ao(x, y + 1), ao(x + 1, y + 1), ao(x + 1, y)); }
      if (c === 0) continue; const k = matOf(x, y), O = add(k), S8 = k == 'g' ? 2 : 8, U = (a, b) => [a / S8, b / S8];
      quad(O, corner(x, y, 2), corner(x, y + 1, 2), corner(x + 1, y + 1, 2), corner(x + 1, y, 2), U(x, y), U(x, y + 1), U(x + 1, y + 1), U(x + 1, y), .8, .8, .8, .8);
      /* the four sides that face open floor, each in 2 x 2 pieces with a bulge in the middle */
      for (const [dx, dy, ax, ay, bx, by] of [[0, 1, 0, 1, 1, 1], [0, -1, 1, 0, 0, 0], [1, 0, 1, 1, 1, 0], [-1, 0, 0, 0, 0, 1]]) {
        if (at(x + dx, y + dy) !== 0) continue; const m = [], rock = c != 4 && c != 1;
        for (let l = 0; l < 3; l++) { const a = corner(x + ax, y + ay, l), b = corner(x + bx, y + by, l), q = rock ? hash(x * 4 + dx, y * 4 + dy, l + 20) * .16 : 0; m.push([a, [(a[0] + b[0]) / 2 + dx * q, (a[1] + b[1]) / 2 + (rock && l == 1 ? hash(x, y, l + 40) * .3 : 0), (a[2] + b[2]) / 2 + dy * q], b]); }
        const u0 = (dx ? y : x) + (dx > 0 || dy < 0 ? 1 : 0), us = dx > 0 || dy < 0 ? -1 : 1, sh = [.42, .82, 1];
        for (let l = 0; l < 2; l++)for (let i = 0; i < 2; i++) { const uv = (i, l) => [(u0 + us * i * .5) / S8, -(m[l][i][1]) / S8 + .37]; quad(O, m[l][i], m[l][i + 1], m[l + 1][i + 1], m[l + 1][i], uv(i, l), uv(i + 1, l), uv(i + 1, l + 1), uv(i, l + 1), sh[l], sh[l], sh[l + 1], sh[l + 1]); }
      }
    }
      if (CHK[id]) drop(CHK[id]); CHK[id] = up(B, ci, cj);
    }
    if (fresh) { /* the cave roof */ B = {}; const R = add('r'), RP = (a, b) => [a, CH + hash(a, b, 77) * .9, b]; for (let y = -2; y < H + 2; y += 2)for (let x = -2; x < W + 2; x += 2) quad(R, RP(x, y), RP(x + 2, y), RP(x + 2, y + 2), RP(x, y + 2), [x / 8, y / 8], [(x + 2) / 8, y / 8], [(x + 2) / 8, (y + 2) / 8], [x / 8, (y + 2) / 8], .75, .75, .75, .75); if (roof) drop(roof); roof = up(B, 0, 0); }
  }
  const drop = c => { for (const k in c.m) gl.deleteBuffer(c.m[k].b); };
  function up(B, ci, cj) { const c = { m: {}, ci, cj }; for (const k in B) if (B[k].length) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(B[k]), gl.STATIC_DRAW); c.m[k] = { b, n: B[k].length / 9 }; } return c; }
  /* is any of this piece on the screen: all 8 corners past the same edge means no */
  function inView(c, vp) { const x0 = c.ci * CK - .7, z0 = c.cj * CK - .7, x1 = x0 + CK + .4, z1 = z0 + CK + .4, o = [0, 0, 0, 0, 0]; for (const x of [x0, x1]) for (const y of [0, WH + .2]) for (const z of [z0, z1]) { const X = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], Y = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (X < -w) o[0]++; if (X > w) o[1]++; if (Y < -w) o[2]++; if (Y > w) o[3]++; if (w > FAR + 2 + (top() ? TP.cam.d : 0)) o[4]++; } return !o.includes(8); }
  function sphere(n, m) { const o = [], P = (i, j) => { const a = i / n * 6.28318, b = j / m * 3.14159; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a), i / n, j / m]; }; for (let j = 0; j < m; j++)for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); o.push(a, d, c, a, c, b); } return o; }
  function debris(x, y, c) { const pal = c == 2 ? [[.55, .38, .22], [.42, .28, .16]] : c == 6 ? [[1, .8, .25], [.45, .46, .5]] : [[.5, .52, .56], [.36, .38, .42]]; for (let i = 0; i < 16 && TP.part.length < 260; i++)TP.part.push({ x: x + (Math.random() - .5) * .8, y: Math.random() * WH, z: y + (Math.random() - .5) * .8, vx: (Math.random() - .5) * 3, vy: 1 + Math.random() * 2.5, vz: (Math.random() - .5) * 3, r: .03 + Math.random() * .06, t: .9 + Math.random() * .5, c: pal[i & 1] }); }

  /* ---------- what lies on the ground (water, lair pads, workshops, traps, gas) is painted by the game itself and laid over the floor ---------- */
  let DS = 20; const DX = LOW ? 512 : 1024;
  function decal(now) {
    if (now - decT < (LOW ? 110 : 60)) return; decT = now; DS = top() ? 32 : 20; const p = me(), [px, py] = posOf(p), q = dec[1], S2 = DX / (DS * T), ox = Math.round(px) - DS / 2, oy = Math.round(py) - DS / 2; decO = [ox - .5, oy - .5];
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, DX, DX); q.setTransform(S2, 0, 0, S2, -ox * T * S2, -oy * T * S2);
    const x0 = Math.max(0, ox), y0 = Math.max(0, oy), x1 = Math.min(W, ox + DS), y1 = Math.min(H, oy + DS), t = now / 1000, g1 = g, run = f => { q.save(); try { f(); } catch (e) { if (!TP.warned) { TP.warned = 1; console.warn('tp ground', e); } } q.restore(); };
    g = q; try {
      run(() => lqWater(x0, x1, y0, y1)); run(() => drawEvents(x0, x1, y0, y1)); for (const l of G.lairs) run(() => drawWay3(l.x * T + 20, l.y * T + 20, inGame(G.ps[l.i]) ? COL[l.i] : '#333', t)); for (const d of G.dist || []) run(() => drawDist(d, t)); if (G.plates) run(() => drawPlates());
      for (const z of G.traps || []) run(() => { q.globalAlpha = z.cd > 0 ? .35 : .9; q.drawImage(TRPC[z.k], z.x * T + 4, z.y * T + 4, 32, 32); }); for (const m of G.mines || []) run(() => { ell(m.x * T + 20, m.y * T + 24, 13, 8, '#5a1408'); ell(m.x * T + 20, m.y * T + 24, 10, 5.5, '#e8431a'); });
      for (const f of G.fl) if (f.c === 'rgba(110,210,80,.6)') run(() => drawGas(f, t)); run(drawDust);
    } finally { g = g1; }
    tex('decal', dec[0], 0, 1);
  }
  /* creatures (mimics, goblins, golems ...) are still the flat drawings of the normal game, stood upright facing the camera */
  const capC = {}; function capture(id, x, y, now, fn) {
    let c = capC[id]; if (!c) c = capC[id] = { c: mk(256, 256), t: 0 }; if (now - c.t > (LOW ? 110 : 55)) { c.t = now; const q = c.c[1], g1 = g; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 256, 256); q.setTransform(2, 0, 0, 2, 128 - (x * T + 20) * 2, 200 - (y * T + 32) * 2); q.save(); g = q; try { fn(); } catch (e) { } finally { g = g1; q.restore(); } tex('cap' + id, c.c[0], 0, 1); } return TX['cap' + id];
  }

  /* ---------- imps ---------- */
  function impUp(DG) {
    if (IMP[DG.name]) return IMP[DG.name]; dgModel(DG); if (!DG.md) return null; const { buf, an, ci, ni } = DG.md, hd = new Int32Array(buf, 0, 4), n = hd[1]; let o = 16;
    const pos = new Int16Array(buf, o, 3 * n); o += 6 * n; const uv = new Uint16Array(buf, o, 2 * n); o += 4 * n; const jt = new Uint8Array(buf, o, 4 * n); o += 4 * n; const wt = new Uint8Array(buf, o, 4 * n);
    const bf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }, tx = im => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; };
    /* the kick and dig are made from the idle stance here: the menu models only come with walk, idle and flex */
    const bi = {}; an.bones.forEach((b, i) => bi[b] = i); const clip = (N, turns) => { const q = [], t = []; for (let f = 0; f < N; f++) { const Q = an.idle.q[0].slice(); for (const [b, fn] of turns) { const i = bi[b]; if (i === undefined) continue; const a = fn(f / (N - 1)) / 2, s = Math.sin(a), c = Math.cos(a), [x, y, z, w] = Q.slice(i * 4, i * 4 + 4); Q[i * 4] = w * s + x * c; Q[i * 4 + 1] = y * c + z * s; Q[i * 4 + 2] = z * c - y * s; Q[i * 4 + 3] = w * c - x * s; } q.push(Q); t.push(an.idle.t[0]); } return { n: N, q, t }; };
    const sw = u => u < .3 ? .7 * u / .3 : u < .55 ? .7 - 2.1 * (u - .3) / .25 : -1.4 * (1 - (u - .55) / .45), ch = o => u => -1.1 + 1.0 * Math.sin((u + o) * 6.283);
    return IMP[DG.name] = { n, at: [[bf(pos), 'aP', 3, gl.SHORT, false], [bf(uv), 'aU', 2, gl.UNSIGNED_SHORT, true], [bf(jt), 'aJ', 4, gl.UNSIGNED_BYTE, false], [bf(wt), 'aW', 4, gl.UNSIGNED_BYTE, true]], tx: [tx(ci), tx(ni)], gl: { an, nb: hd[2] }, kick: clip(12, [['thighR', sw], ['shinR', u => u < .3 ? 1.1 * u / .3 : 1.1 * Math.max(0, 1 - (u - .3) / .2)], ['spine', u => .25 * Math.sin(u * 3.14)], ['uarmL', u => -.8 * Math.sin(u * 3.14)], ['uarmR', u => .8 * Math.sin(u * 3.14)]]), dig: clip(12, [['uarmR', ch(0)], ['uarmL', ch(.5)], ['spine', u => .12 + .1 * Math.sin(u * 12.5)]]) };
  }
  const AN = new WeakMap();
  function drawImps(vp, now, dt, lights) {
    use(PI_, vp, lights); const u = PI_.u, eye = TP.cam.e;
    for (const p of G.ps) {
      if (!p.alive || p.ug || (p.inv > 0 && Math.floor(p.inv * 10) % 2)) continue; const [x, y] = posOf(p); if (Math.hypot(x - eye[0], y - eye[2]) > FAR + 1 + (top() ? 8 : 0)) continue;
      let a = AN.get(p); if (!a) AN.set(p, a = { x, y, yaw: 0, ph: 0, dn: p.digN | 0, kn: p.kickN | 0, hp: p.hp }); const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy); a.x = x; a.y = y; const DG = dgOf(p.i); if (!DG) continue; const M = impUp(DG); if (!M) continue;
      const mine = p === me(), P = CHARS[CHR[p.i]], sc = IS * clamp((DG.H || 1) * P.sz, .86, 1.18); let back = 1;
      let want = a.yaw; if (mine && top()) { if (now - (a.kt || 0) < 380 && TP.kd) want = Math.atan2(TP.kd[0], TP.kd[1]); else if (d > .003 && d < 1) want = Math.atan2(dx, dy); } else if (mine) { want = Math.atan2(Math.sin(TP.yaw), -Math.cos(TP.yaw)); if (dx * Math.sin(TP.yaw) - dy * Math.cos(TP.yaw) < -.001) back = -1; } else if (d > .003 && d < 1) want = Math.atan2(dx, dy); else if (p.fx || p.fy) want = Math.atan2(p.fx, p.fy);
      let e = want - a.yaw; e -= Math.round(e / 6.28318) * 6.28318; a.yaw += e * Math.min(1, dt * (mine ? 22 : 9)); if (d < 1.5 && d > .001) { a.ph += back * d / (sc * DG.STRIDE * DGSLOW * .9); a.mv = now; }
      if ((p.digN | 0) !== a.dn) { a.dn = p.digN | 0; if (!(now - (a.dt || 0) < 420)) a.d0 = now; a.dt = now; } if ((p.kickN | 0) !== a.kn) { a.kn = p.kickN | 0; a.kt = now; } if (p.hp < a.hp - .5) a.ht = now; a.hp = p.hp; if (mine && TP.cam.d < .75) continue;
      const mv = now - (a.mv || 0) < 90; let c = M.gl.an.idle, t = now / 4000 + p.i * .3; if (now - (a.kt || 0) < 380) { c = M.kick; t = Math.min(.9, (now - a.kt) / 380 * .9); } else if (now - (a.dt || 0) < 300) { c = M.dig; t = ((now - a.d0) / 420) % 1 * .91; } else if (mv) { c = M.gl.an.walk; t = a.ph; }
      dgPose(M, c, t); for (const [b, n, s, ty, nm] of M.at) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(PI_.a[n]); gl.vertexAttribPointer(PI_.a[n], s, ty, nm, 0, 0); } M.tx.forEach((q, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, q); });
      gl.uniform1i(u.uCol, 0); gl.uniform1i(u.uNrm, 1); gl.uniform4fv(u.uB, M.gl.G); gl.uniform4f(u.uM, x, y, Math.sin(a.yaw), Math.cos(a.yaw)); gl.uniform1f(u.uSc, sc); gl.uniform1f(u.uY, p.tun && p.tun.air ? .6 : 0); const hk = clamp(1 - (now - (a.ht || -999)) / 200, 0, 1); gl.uniform4f(u.uFl, 1, .25, .2, hk * .7); gl.drawArrays(gl.TRIANGLES, 0, M.n);
    }
  }
  /* ---------- drawing helpers ---------- */
  const persp = (f, a, n, r) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]; };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++)for (let r = 0; r < 4; r++)o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  function use(P, vp, L) { for (let i = 0; i < 8; i++)gl.disableVertexAttribArray(i); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform3fv(P.u.uEye, TP.cam.e); gl.uniform1f(P.u.uF0, top() ? TP.cam.d : 0); if (P.u.uHs) gl.uniform1f(P.u.uHs, HS()); if (L && P.u.uLP) { gl.uniform4fv(P.u.uLP, L.p); gl.uniform3fv(P.u.uLC, L.c); } }
  function world(b, n) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [k, s, o] of [['aP', 3, 0], ['aU', 2, 12], ['aN', 3, 20], ['aS', 1, 32]]) { gl.enableVertexAttribArray(PW.a[k]); gl.vertexAttribPointer(PW.a[k], s, gl.FLOAT, false, 36, o); } gl.drawArrays(gl.TRIANGLES, 0, n); }
  let FB = new Float32Array(54 * 400), Q = []; /* flat pictures of this frame: texture, blend, distance, 6 corners */
  const quad3 = (t, add, d, P, uv, c) => { const v = [], [u0, v0, u1, v1] = uv || [0, 0, 1, 1], U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (const i of [0, 1, 2, 0, 2, 3]) v.push(P[i][0], P[i][1], P[i][2], U[i][0], U[i][1], c[0], c[1], c[2], c[3]); Q.push({ t, add, d, v }); };
  /* facing the camera (up = stays upright), centred on x,y,z */
  function bill(t, x, y, z, w, h, c, add, uv, up) { const C = TP.cam, r = C.r, k = up && !(up === 1 && top()) ? [0, 1, 0] : C.u; if (up === 1 && top()) { x += k[0] * y; z += k[2] * y; y *= k[1]; } const e = C.e, d = Math.hypot(x - e[0], y - e[1], z - e[2]); if (d > FAR + 1 + (top() ? C.d : 0) || (x - e[0]) * C.f[0] + (y - e[1]) * C.f[1] + (z - e[2]) * C.f[2] < -1) return; const p = (a, b) => [x + r[0] * a * w / 2 + k[0] * b * h / 2, y + r[1] * a * w / 2 + k[1] * b * h / 2, z + r[2] * a * w / 2 + k[2] * b * h / 2]; quad3(t, add, d, [p(-1, 1), p(1, 1), p(1, -1), p(-1, -1)], uv, c || [1, 1, 1, 1]); }
  function flat(t, x, z, r, c, add, y) { const e = TP.cam.e; y = y || .015; quad3(t, add, Math.hypot(x - e[0], e[1], z - e[2]) + 1, [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]], null, c || [1, 1, 1, 1]); }
  function flush(vp) {
    use(PS, vp); Q.sort((a, b) => (a.add ? 1 : 0) - (b.add ? 1 : 0) || b.d - a.d); gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform1i(PS.u.uT, 0); gl.activeTexture(gl.TEXTURE0); gl.bindBuffer(gl.ARRAY_BUFFER, bufS); const nf = Q.length * 54; if (FB.length < nf) FB = new Float32Array(nf * 2); for (let i = 0; i < Q.length; i++)FB.set(Q[i].v, i * 54); gl.bufferData(gl.ARRAY_BUFFER, FB.subarray(0, nf), gl.STREAM_DRAW);
    for (const [k, s, o] of [['aP', 3, 0], ['aU', 2, 12], ['aC', 4, 20]]) { gl.enableVertexAttribArray(PS.a[k]); gl.vertexAttribPointer(PS.a[k], s, gl.FLOAT, false, 36, o); }
    for (let i = 0; i < Q.length;) { let j = i + 1; while (j < Q.length && Q[j].t === Q[i].t && !!Q[j].add === !!Q[i].add) j++; gl.blendFunc(gl.ONE, Q[i].add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, Q[i].t); gl.drawArrays(gl.TRIANGLES, i * 6, (j - i) * 6); i = j; } gl.depthMask(true); gl.disable(gl.BLEND); Q = [];
  }
  const hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, BC = { fire: [1, .5, .15], poison: [.5, 1, .25], lightning: [.4, .85, 1], frost: [.7, .92, 1] };

  /* ---------- camera: over the right shoulder; it slides in when a wall is behind you ---------- */
  function wallHit(x, y, z, r) { if (y < .12 || y > CH - .6) return true; if (y > WH + r) return false; for (const a of [-r, r]) for (const b of [-r, r]) if (solid(Math.round(x + a), Math.round(z + b))) return true; return false; }
  function camera(dt) {
    const p = me(), [px, py] = posOf(p); if (!TP.look) TP.look = [px, py]; const k = Math.hypot(px - TP.look[0], py - TP.look[1]) > 3 ? 1 : Math.min(1, dt * 24); TP.look[0] += (px - TP.look[0]) * k; TP.look[1] += (py - TP.look[1]) * k;
    if (top()) {
      const hd = TP.hd * (TP.R.w < TP.R.h ? 1.1 : 1), s = Math.sin(TP.yaw), c = Math.cos(TP.yaw), sp = Math.sin(TP.hp), cp = Math.cos(TP.hp), f = [s * cp, -sp, -c * cp]; TP.shake = Math.max(0, TP.shake - dt * 2.2); const q = TP.shake * TP.shake * .22, j = () => (Math.random() - .5) * q;
      TP.cam = { e: [TP.look[0] - f[0] * hd + j(), .5 - f[1] * hd + j(), TP.look[1] - f[2] * hd + j()], f, r: [c, 0, s], u: [s * sp, cp, -c * sp], d: hd }; return;
    }
    const sy = Math.sin(TP.yaw), cy = Math.cos(TP.yaw), sp = Math.sin(TP.pitch), cp = Math.cos(TP.pitch), f = [sy * cp, -sp, -cy * cp], r = [cy, 0, sy], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; let P = [TP.look[0], 1.02, TP.look[1]], s = 0; while (s < .38 && !wallHit(P[0] + r[0] * (s + .04), P[1], P[2] + r[2] * (s + .04), .1)) s += .04; TP.sh = (TP.sh || 0) + (s - (TP.sh || 0)) * Math.min(1, dt * (s < TP.sh ? 30 : 6)); P = [P[0] + r[0] * TP.sh, P[1], P[2] + r[2] * TP.sh];
    let d = 0; while (d < TP.dist && !wallHit(P[0] - f[0] * (d + .06), P[1] - f[1] * (d + .06), P[2] - f[2] * (d + .06), .13)) d += .06; TP.cd = TP.cd === undefined || d < TP.cd ? d : TP.cd + (d - TP.cd) * Math.min(1, dt * 5);
    TP.shake = Math.max(0, TP.shake - dt * 2.2); const q = TP.shake * TP.shake * .09, j = () => (Math.random() - .5) * q, e = [P[0] - f[0] * TP.cd + j(), P[1] - f[1] * TP.cd + j(), P[2] - f[2] * TP.cd + j()];
    TP.cam = { e, f, r, u: [-u[0], -u[1], -u[2]].map((v, i) => u[1] < 0 ? v : u[i]), d: TP.cd };
  }
  const viewM = C => { const { e, f, r, u } = C, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -d(r, e), -d(u, e), d(f, e), 1]; };

  /* ---------- free aim: where the crosshair points on the ground, and a bomb that rolls exactly that way ---------- */
  /* from above: the spot on the ground (or the wall) under the mouse pointer */
  function ray() { const C = TP.cam, t = Math.tan(TP.fov / 2), R = TP.R, a = ((TP.mx - R.x) / R.w * 2 - 1) * t * R.w / R.h, b = (1 - (TP.my - R.y) / R.h * 2) * t, d = [0, 1, 2].map(i => C.f[i] + C.r[i] * a + C.u[i] * b), l = Math.hypot(...d); return d.map(v => v / l); }
  function aimTop() { const e = TP.cam.e, d = ray(); if (d[1] > -.05) return [e[0] + d[0] * 40, e[2] + d[2] * 40]; const h = WH * HS(), t1 = -e[1] / d[1]; let t = (h - e[1]) / d[1]; for (; t < t1; t += .06) if (solid(Math.round(e[0] + d[0] * t), Math.round(e[2] + d[2] * t))) break; t = Math.min(t, t1); return [e[0] + d[0] * t, e[2] + d[2] * t]; }
  function aimPoint() { const C = TP.cam; if (!C) return null; if (top()) return aimTop(); const { e, f } = C; let t = 0; for (; t < 16; t += .08) { const x = e[0] + f[0] * t, y = e[1] + f[1] * t, z = e[2] + f[2] * t; if (y <= 0.05) break; if (t > C.d * .6 && y < WH && solid(Math.round(x), Math.round(z))) break; } return [e[0] + f[0] * t, e[2] + f[2] * t]; }
  /* fingers have no pointer: the kick goes where the bomb button is dragged, or else the way the imp last walked */
  function touchDir() { const s = Math.sin(TP.yaw), c = Math.cos(TP.yaw), a = TP.aim; if (a && a.far) { const l = Math.hypot(a.dx, a.dy), x = a.dx / l, y = a.dy / l; return [c * x - s * y, s * x + c * y]; } return TP.face || [s, -c]; }
  function aimDir(x, y) { if (top() && TP.tc) return touchDir(); const a = aimPoint(), sy = Math.sin(TP.yaw), cy = -Math.cos(TP.yaw); if (!a) return [sy, cy]; const dx = a[0] - x, dy = a[1] - y, l = Math.hypot(dx, dy); if (top()) { if (l > .3) return [dx / l, dy / l]; const [px, py] = posOf(me()), ex = a[0] - px, ey = a[1] - py, m = Math.hypot(ex, ey); return m > .05 ? [ex / m, ey / m] : [sy, cy]; } /* pointing at your own feet: straight ahead */ return l < .9 || (dx * sy + dy * cy) / l < .3 ? [sy, cy] : [dx / l, dy / l]; }
  const bpos = b => [b.x + (b.ox || 0), b.y + (b.oy || 0)];
  function hitsWall(x, y, b, fx, fy) { for (let ty = Math.floor(y - BR + .5); ty <= Math.floor(y + BR + .5); ty++)for (let tx = Math.floor(x - BR + .5); tx <= Math.floor(x + BR + .5); tx++) { if (!fOver(x, y, tx, ty, BR)) continue; if (solid(tx, ty)) return true; } /* another bomb: they touch as balls, and two never share a tile (moving apart is always allowed) */ const tx = Math.round(x), ty = Math.round(y); for (const o of G.bombs) { if (o === b) continue; if (o.x === tx && o.y === ty && !(b && b.x === tx && b.y === ty)) return true; const [ox, oy] = bpos(o), d = Math.hypot(x - ox, y - oy); if (d < BR * 2 && !(b && d >= Math.hypot(fx - ox, fy - oy))) return true; } return false; }
  /* one small step of a rolling bomb: slows down evenly, bounces off walls with less than half its speed. false = it has stopped */
  function rollStep(s, b, dt) {
    const v = Math.hypot(s.vx, s.vy); if (v < .5) return false; const nv = Math.max(0, v - s.a * dt), k = nv / v; s.vx *= k; s.vy *= k; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt; if (!hitsWall(nx, ny, b, s.x, s.y)) { s.x = nx; s.y = ny; return true; }
    const bx = hitsWall(nx, s.y, b, s.x, s.y), by = hitsWall(s.x, ny, b, s.x, s.y); s.bn = (s.bn || 0) + 1; if (s.bn > 3) return false; if (bx || !by) s.vx *= -.45; else s.vx *= .8; if (by || !bx) s.vy *= -.45; else s.vy *= .8; return true;
  }
  const launch = (b, p, d) => { const r = 5 + flOf(p), [x, y] = bpos(b); return { x, y, vx: d[0] * KV, vy: d[1] * KV, a: KV * KV / (2 * r) }; };
  function kickable(p) { if (TP.aim && TP.aim.b) { const b = TP.aim.b, [x, y] = posOf(p), [bx, by] = bpos(b); return G.bombs.includes(b) && !b.sl && !b.tpr && Math.hypot(bx - x, by - y) < 1.8 ? b : null; } const q = kickQuick(p); if (q) return q; const [x, y] = posOf(p), [sy, cy] = top() ? aimDir(x, y) : [Math.sin(TP.yaw), -Math.cos(TP.yaw)]; let best = null, bd = 1.55; for (const b of G.bombs) { if (b.sl || b.tpr) continue; const [bx, by] = bpos(b), d = Math.hypot(bx - x, by - y); if (d < bd && (d < .75 || ((bx - x) * sy + (by - y) * cy) / d > .35)) { bd = d; best = b; } } return best; }
  function kickFree(p) { const b = kickable(p); if (!b || !p.alive || p.ug || G.over) return false; b.tpr = launch(b, p, TP.kd = aimDir(...bpos(b))); b.kk = 1; b.o = b.o || p; b.tpk = p; p.kickN = (p.kickN | 0) + 1; sfx('stone', b.x, b.y, false); return true; }
  function rollTick(dt) {
    for (const b of G.bombs.slice()) {
      const s = b.tpr; if (!s) continue; const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * dt / .08)), bn = s.bn || 0; let go = true; b.rl = b.rl || [1, 0, 0, 0, 1, 0, 0, 0, 1];
      for (let i = 0; i < n && go; i++) {
        const ox = s.x, oy = s.y; go = rollStep(s, b, dt / n); spin(b.rl, s.x - ox, s.y - oy); const tx = Math.round(s.x), ty = Math.round(s.y);
        if (tx !== b.x || ty !== b.y) { if (G.water[ty][tx]) { G.bombs = G.bombs.filter(q => q !== b); if (!b.free && b.o) b.o.bombs--; note(tx, ty, 'Splash!', '#7fc8ff'); go = false; break; } if (bombStrike(b, tx, ty)) { go = false; break; } b.x = tx; b.y = ty; }
        b.ox = s.x - b.x; b.oy = s.y - b.y;
      }
      if ((s.bn || 0) > bn) sfx('stone', b.x, b.y, false); if (!go) b.tpr = null;
    }
  }
  function spin(m, dx, dy) { const l = Math.hypot(dx, dy); if (l < 1e-6) return; const a = l / BR, x = dy / l, z = -dx / l, c = Math.cos(a), s = Math.sin(a), t = 1 - c, R = [t * x * x + c, -s * z, t * x * z, s * z, c, -s * x, t * x * z, s * x, t * z * z + c], o = m.slice(); for (let i = 0; i < 3; i++)for (let j = 0; j < 3; j++)m[i * 3 + j] = R[i * 3] * o[j] + R[i * 3 + 1] * o[3 + j] + R[i * 3 + 2] * o[6 + j]; }

  /* ---------- one frame ---------- */
  let last = 0;
  function frame() {
    const now = performance.now(), rawdt = (now - last) / 1000, dt = Math.min(.05, rawdt || .016); last = now; const cr = cv.getBoundingClientRect(), R = TP.R; R.x = cr.left + cv.clientLeft; R.y = cr.top + cv.clientTop; R.w = cv.clientWidth || innerWidth; R.h = cv.clientHeight || innerHeight;
    /* too slow for a while: draw with fewer pixels, step by step */ TP.pr = TP.pr || Math.min(1.5, devicePixelRatio || 1); if (!paused && rawdt < .25) { TP.ft += rawdt; TP.fn++; if (TP.ft > 1.5) { TP.fps = Math.round(TP.fn / TP.ft); if (TP.fps < 42 && TP.pr > (LOW ? .7 : 1)) TP.pr = Math.max(LOW ? .7 : 1, TP.pr * .85); TP.ft = TP.fn = 0; } }
    const pr = TP.pr, w = Math.round(R.w * pr), h = Math.round(R.h * pr), pl = [R.x, R.y, R.w, R.h].join(); if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; } if (TP.pl !== pl) { TP.pl = pl; glc.style.left = R.x + 'px'; glc.style.top = R.y + 'px'; glc.style.width = R.w + 'px'; glc.style.height = R.h + 'px'; }
    G.fogOn = false; G.fog = 0; build(); camera(paused ? 0 : dt); decal(now); const C = TP.cam, vp = mul(persp(TP.fov = top() ? (R.w < R.h ? 58 : 45) * Math.PI / 180 : FOV, w / h, top() ? .5 : .05, top() ? 80 : 40), viewM(C)); TP.vp = vp; const LP = [], add = (x, y, z, r, c, k) => LP.push([x, y, z, r, c[0] * k, c[1] * k, c[2] * k, Math.hypot(x - C.e[0], z - C.e[2]) - r]);
    const p0 = me(), [mx, my] = posOf(p0); const keep = top() ? [mx, 5, my, 17, 1.05, .9, .7, -99] : [mx, 1.9, my, 9, .95, .78, .55, -99]; LP.push(keep);
    /* blasts */
    const seen = {}; for (const f of G.fl) { if (f.c && f.c.slice(0, 4) == 'rgba') continue; if (!f.tt0) { f.tt0 = Math.max(f.t, .2); if (!f.c) { const d = Math.hypot(f.x - mx, f.y - my); if (d < 7) TP.shake = Math.max(TP.shake, 1.15 - d / 7); } } const k = clamp(f.t / f.tt0, 0, 1), kd = f.bk || 'fire', c = f.c && f.c[0] == '#' && f.c.length == 7 ? hex(f.c) : BC[kd] || BC.fire, z = ((f.x * 7 + f.y * 13) % 10) / 10; const spr = f.c ? glow() : art('bfx' + kd, 128, 128, q => q.drawImage(bfxSpr(kd), 0, 0)), cc = f.c ? c : kd == 'fire' ? [1, 1, 1] : [1, 1, 1];
      for (let j = 0; j < 3; j++) { const u = 1 - k, a = Math.min(1, k * 1.6) * .8; bill(spr, f.x + Math.sin(z * 30 + j * 2.1) * .22, .28 + j * .3 + u * (.35 + j * .2), f.y + Math.cos(z * 20 + j * 2.4) * .22, (1.15 - j * .2) * (.7 + .5 * u), (1.25 - j * .15) * (.7 + .5 * u), [cc[0], cc[1], cc[2], a], 1); } if (!f.c && k < .55) bill(art('smoke', 128, 128, q => q.drawImage(bfxSpr('s'), 0, 0)), f.x, .7 + (1 - k) * .7, f.y, 1.1, 1.1, [1, 1, 1, .4 * Math.min(1, k * 4)]); const g3 = (f.x >> 1) + ',' + (f.y >> 1); if (!seen[g3]) { seen[g3] = 1; add(f.x, .7, f.y, 5, c, 2.2 * k); } }
    /* bombs: real balls that roll */
    const sb = []; for (const b of G.bombs) {
      const gd = b.tpr ? null : bombGlide(b), x = b.x + (gd ? gd[0] : 0) + (b.ox || 0), y = b.y + (gd ? gd[1] : 0) + (b.oy || 0), m = b.rl || [1, 0, 0, 0, 1, 0, 0, 0, 1], hop = b.hp > 0 ? Math.sin((1 - b.hp) * 3.14) * .5 : 0, R = BR * (b.big ? 1.4 : 1) * (1 + Math.sin(b.t * 14) * .05), kd = BC[b.bk] ? b.bk : 'fire', c = BC[kd], hot = b.t < .9; if (gd) { b.rl = m; spin(m, x - (b.gx0 || x), y - (b.gy0 || y)); } b.gx0 = x; b.gy0 = y; b.pk = kd;
      for (const v of sph) { const X = m[0] * v[0] + m[1] * v[1] + m[2] * v[2], Y = m[3] * v[0] + m[4] * v[1] + m[5] * v[2], Z_ = m[6] * v[0] + m[7] * v[1] + m[8] * v[2]; sb.push(x + X * R, R + hop + Y * R, y + Z_ * R, v[3], v[4], X, Y, Z_, 1.15); } const pu = .5 + .5 * Math.sin(now / (hot ? 38 : 160)), top = [x + m[1] * R * 1.25, R + hop + m[4] * R * 1.25, y + m[7] * R * 1.25];
      flat(blob(), x, y, .36); bill(glow(), top[0], top[1], top[2], .34 + .2 * pu, .34 + .2 * pu, [1, .8, .4, 1], 1); bill(glow(), x, R + hop, y, 1.1 + .3 * pu, 1.1 + .3 * pu, [c[0], c[1], c[2], hot ? .55 * pu + .15 : .22], 1); add(x, .6, y, 3.4, c, hot ? .9 + pu : .7); if (b.o && COL[b.o.i]) flat(ring(), x, y, .38, [...hex(COL[b.o.i]), .8]);
    }
    LP.sort((a, b) => a[7] - b[7]); for (const l of G.lairs) if (LP.length < NL && Math.hypot(l.x - mx, l.y - my) < 16) add(l.x, 1, l.y, 5, hex(COL[l.i]), .8); const L = { p: new Float32Array(NL * 4), c: new Float32Array(NL * 3) }; for (let i = 0; i < NL; i++) { const l = LP[i]; if (l) { L.p.set(l.slice(0, 4), i * 4); L.c.set(l.slice(4, 7), i * 3); } else L.p[i * 4 + 3] = 1; }
    gl.viewport(0, 0, w, h); gl.clearColor(.06, .046, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); use(PW, vp, L); gl.uniform1i(PW.u.uT, 0); gl.uniform1i(PW.u.uD, 1); gl.uniform3f(PW.u.uDO, decO[0], decO[1], DS); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, TX.decal || white());
    const seenC = Object.values(CHK).filter(c => inView(c, vp)), ks = new Set(); for (const c of seenC) for (const k in c.m) ks.add(k); if (!top()) ks.add('r');
    for (const k of ks) { const [t, c] = matTex(k); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform3fv(PW.u.uTint, c); gl.uniform1f(PW.u.uK, k == 'f' ? 2 : 1); if (k == 'r') world(roof.m.r.b, roof.m.r.n); else for (const q of seenC) if (q.m[k]) world(q.m[k].b, q.m[k].n); }
    if (sb.length) { const t = art('bomb', 256, 128, q => { q.fillStyle = '#3b3e48'; q.fillRect(0, 0, 256, 128); q.fillStyle = '#6e7280'; q.fillRect(0, 56, 256, 16); for (let i = 0; i < 8; i++) { q.fillStyle = '#c9ccd6'; q.beginPath(); q.arc(16 + i * 32, 64, 5, 0, 7); q.fill(); } q.fillStyle = '#d8a24a'; q.fillRect(0, 0, 256, 13); }); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform3f(PW.u.uTint, 1.2, 1.2, 1.2); gl.uniform1f(PW.u.uK, 0); gl.uniform1f(PW.u.uHs, 1); gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sb), gl.STREAM_DRAW); world(bufB, sb.length / 9); }
    drawImps(vp, now, dt, L); gl.activeTexture(gl.TEXTURE0);
    for (const p of G.ps) if (p.alive && !p.ug) { const [x, y] = posOf(p); flat(blob(), x, y, .46); flat(ring(), x, y, .44, [...hex(COL[p.i]), .75]); if (p.sh > 0) bill(glow(), x, .6, y, 1.7, 1.7, [.4, .9, 1, .4], 1); }
    /* treasure and pick-ups */
    const li = prI('loot'); for (const t of G.tr) { const x = t.fx === undefined ? t.x : t.fx, y = t.fy === undefined ? t.y : t.fy; flat(blob(), x, y, .34); const bob = Math.sin(now / 450 + x * 3 + y) * .03; if (li) { const f = Math.round((.5 + .5 * Math.sin(now / 670 + x * 1.7 + y * 2.3)) * (LOOTN - 1)), r = LOOTR[t.v] || 0, W0 = li.naturalWidth || li.width, H0 = li.naturalHeight || li.height; bill(tex('loot', li), x, .4 + bob, y, .82, .82, null, 0, [f * LOOTS / W0, r * LOOTS / H0, (f + 1) * LOOTS / W0, (r + 1) * LOOTS / H0], 1); } bill(glow(), x, .4, y, 1.2, 1.2, [1, .8, .3, .16], 1); }
    for (const u of G.pu) { bill(glow(), u.x, .5, u.y, .9 + .1 * Math.sin(now / 200), .9, [.5, .9, 1, .9], 1); flat(ring(), u.x, u.y, .3, [.5, .9, 1, .8]); }
    /* creatures */
    const near = m => { const [x, y] = posOf(m); return Math.hypot(x - mx, y - my) < (top() ? 20 : 14); }, stand = (id, m, h, fn) => { const [x, y] = posOf(m); bill(capture(id, x, y, now, fn), x, .9 * h, y, 3.2 * h, 3.2 * h, null, 0, null, 1); };
    (G.mons || []).forEach((m, i) => { if (m.alive && near(m)) stand('m' + i, m, 1, () => { const a = G.mons, n = niDraw, u = drawTunnels; G.mons = [m]; niDraw = drawTunnels = () => { }; /* those two draw things all over the map, not this creature */ try { drawMons(); } finally { G.mons = a; niDraw = n; drawTunnels = u; } }); }); (G.mimics || []).forEach((m, i) => { if (m.alive && near(m)) stand('i' + i, m, 1, () => { const a = G.mimics, b = G.gobs; G.mimics = [m]; G.gobs = []; try { drawNpcs(); } finally { G.mimics = a; G.gobs = b; } }); }); (G.gobs || []).forEach((m, i) => { if (near(m)) stand('g' + i, m, 1, () => { const a = G.mimics, b = G.gobs; G.mimics = []; G.gobs = [m]; try { drawNpcs(); } finally { G.mimics = a; G.gobs = b; } }); }); (G.bosses || []).forEach((m, i) => { if (m.alive && near(m)) stand('b' + i, m, 1.2, () => drawKnight(m)); });
    /* lair lights: a column of your colour over your own, so you can find the way home */
    for (const l of G.lairs) if (l.i == p0.i || Math.hypot(l.x - mx, l.y - my) < 9) bill(beam(), l.x, l.i == p0.i ? 3 : 1, l.y, .8, l.i == p0.i ? 6 : 2, [...hex(COL[l.i]), .45], 1, null, 2);
    for (let i = TP.part.length; i--;) { const q = TP.part[i]; if (!paused) { q.t -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.r) { q.y = q.r; q.vy *= -.35; q.vx *= .6; q.vz *= .6; } } if (q.t <= 0) { TP.part.splice(i, 1); continue; } bill(white(), q.x, q.y, q.z, q.r * 2, q.r * 2, [q.c[0], q.c[1], q.c[2], Math.min(1, q.t * 3)]); }
    /* the path your kick would take: dots on the ground, bounces included */
    const kb = p0.alive && !G.over && kickable(p0); TP.dots = []; if (kb) { const s = launch(kb, p0, aimDir(...bpos(kb))); let run = 0, n = 0, X = s.x, Y = s.y; while (rollStep(s, kb, .012) && n++ < 260) { run += Math.hypot(s.x - X, s.y - Y); X = s.x; Y = s.y; if (run > .38) { run = 0; TP.dots.push([X, Y]); } } TP.dots.push([s.x, s.y]); TP.dots.forEach((q, i) => flat(glow(), q[0], q[1], i == TP.dots.length - 1 ? .001 : .13, [1, .85, .35, .95], 1, .03)); flat(ring(), s.x, s.y, .3, [1, .85, .35, .9], 0, .03); }
    flush(vp); hud(kb);
  }
  function proj(x, y, z) { const m = TP.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .1) return null; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 * VW + VW / 2, VH / 2 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5 * VH, w]; }
  /* can the camera see this point, or is a wall in the way */
  function sees(x, y, z) { if (top()) return true; const e = TP.cam.e, d = Math.hypot(x - e[0], y - e[1], z - e[2]), n = Math.ceil(d / .15); for (let i = 1; i < n; i++) { const k = i / n, a = e[1] + (y - e[1]) * k; if (a < WH && solid(Math.round(e[0] + (x - e[0]) * k), Math.round(e[2] + (z - e[2]) * k))) return false; } return true; }
  function hud(kb) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height); g.setTransform(KS, 0, 0, KS, 0, 0); const p = me(), tx = (s, x, y, f, c, a) => { g.font = f; g.textAlign = a || 'center'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }, F = n => 'bold ' + n + 'px "Trebuchet MS",sans-serif';
    for (const q of G.ps) { if (q === p || !q.alive || q.ug) continue; const [x, y] = posOf(q); if (Math.hypot(x - TP.look[0], y - TP.look[1]) > (top() ? 18 : 16) || !sees(x, 1.1, y)) continue; const s = proj(x, 1.5, y); if (!s) continue; tx(NAMES[q.i], s[0], s[1] - 8, F(13), COL[q.i]); g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(s[0] - 21, s[1] - 4, 42, 5); g.fillStyle = q.hp > 60 ? '#5be37d' : q.hp > 30 ? '#ffd23f' : '#ff4d4d'; g.fillRect(s[0] - 20, s[1] - 3, 40 * Math.max(0, q.hp) / 100, 3); }
    for (const n of G.notes) { if (Math.hypot(n.x - TP.look[0], n.y - TP.look[1]) > (top() ? 18 : 14) || !sees(n.x, 1.4, n.y)) continue; const s = proj(n.x, 1.3 + (1.5 - n.t) * .5, n.y); if (s) { g.globalAlpha = clamp(n.t * 2, 0, 1); tx(n.txt, s[0], s[1], F(16), n.c); g.globalAlpha = 1; } }
    const tc = top() && TP.tc, up_ = tc && VW < VH; if (p.alive && !G.over && !tc) { const X = top() ? (TP.mx - TP.R.x) / TP.R.w * VW : VW / 2, Y = top() ? (TP.my - TP.R.y) / TP.R.h * VH : VH / 2, c = kb ? '#ffd23f' : '#ffffff', r = kb ? 11 : 8; for (const [w, k] of [[4, 'rgba(0,0,0,.6)'], [2, c]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(X + a * (r - 4), Y + b * (r - 4)); g.lineTo(X + a * (r + 4), Y + b * (r + 4)); } g.stroke(); } g.fillStyle = c; g.fillRect(X - 1, Y - 1, 2, 2); if (kb) tx('KICK', X, Y + 32, F(12), '#ffd23f'); }
    const tl = Math.max(0, Math.ceil(G.time)), tX = up_ ? VW - 62 : VW / 2; if (tc && TP.fps) tx(TP.fps + ' fps', VW - 8, up_ ? 68 : 16, F(11), TP.fps < 30 ? '#ff6b6b' : '#8fd39a', 'right'); tx(Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0'), tX, 32, F(26), tl <= 30 ? '#ff6b6b' : '#f3ece2'); tx('TREASURE ' + G.tr.length + '   ALIVE ' + G.ps.filter(inGame).length, tX, 50, F(up_ ? 9 : 11), '#cdbfae');
    const bx = tc ? 14 : 22, by = tc ? 34 : VH - 66; g.fillStyle = 'rgba(10,8,8,.72)'; g.fillRect(bx - 8, by - 26, 236, 78); tx(NAMES[p.i], bx, by - 8, F(15), COL[p.i], 'left'); tx('LIVES ' + (p.rl + (p.alive || p.rt > 0 ? 1 : 0)), bx + 218, by - 8, F(12), '#cdbfae', 'right'); g.fillStyle = '#2a1512'; g.fillRect(bx, by, 218, 14); g.fillStyle = p.hp > 60 ? '#4bcf6d' : p.hp > 30 ? '#f0b429' : '#ff4d4d'; g.fillRect(bx, by, 218 * clamp(p.hp / 100, 0, 1), 14); tx('HP ' + Math.max(0, Math.round(p.hp)), bx + 109, by + 11.5, F(11), '#fff'); tx('PURSE $' + (p.bag || 0), bx, by + 36, F(14), '#ffd23f', 'left'); tx('BANK $' + p.cash, bx + 218, by + 36, F(14), '#ffe08a', 'right');
    const nb = Math.max(0, bcap(p) - p.bombs); if (!tc) for (let i = 0; i < bcap(p); i++) { g.globalAlpha = i < nb ? 1 : .25; try { bombArt(g, VW - 40 - i * 42, VH - 40, 13, BC[p.bm] ? p.bm : 'fire', performance.now() / 1000); } catch (e) { } g.globalAlpha = 1; } if (!tc) tx('BOMBS', VW - 22, VH - 74, F(12), '#cdbfae', 'right');
    const h = G.lairs.find(l => l.i == p.i); if (h && p.alive) { const s = proj(h.x, 1.9, h.y), d = Math.round(Math.hypot(h.x - posOf(p)[0], h.y - posOf(p)[1])); if (s && d > 3) { tx('YOUR LAIR ' + d, clamp(s[0], 60, VW - 60), clamp(s[1], tc ? 104 : 74, VH - (up_ ? 30 : 110)), F(12), COL[p.i]); } }
    if (!p.alive && !G.over) { g.fillStyle = 'rgba(40,0,0,.35)'; g.fillRect(0, 0, VW, VH); tx(p.rt > 0 ? 'BACK IN ' + Math.ceil(p.rt) : 'OUT', VW / 2, VH * .42, F(40), '#fff'); }
    if (tc) { if (performance.now() < (TP.hint || 0)) (up_ ? ['Swipe the picture to turn the camera.', 'Twist or pinch with two fingers.', 'Bomb button: tap to drop a bomb,', 'drag it and let go to kick that way.'] : ['Swipe the right side to turn the camera. Twist or pinch with two fingers.', 'Bomb button: tap to drop a bomb, drag it and let go to kick that way.']).forEach((q, i) => tx(q, VW / 2, (up_ ? 175 : 104) + i * 18, F(13), i % 2 ? '#fff' : '#ffd23f')); } else if (top()) { if (performance.now() < (TP.hint || 0)) { tx('Hold the right mouse button (or the wheel) and drag to turn the camera, or use the left and right arrows', VW / 2, 82, F(14), '#ffd23f'); tx('Left click: drop a bomb    Right click next to a bomb: kick it to the pointer    Wheel: zoom    T: change view', VW / 2, 102, F(13), '#fff'); } } else if (!TP.lock && !TP.free && !paused && !G.over) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, VH / 2 - 62, VW, 124); tx('CLICK TO PLAY', VW / 2, VH / 2 - 14, F(30), '#ffd23f'); tx('Mouse: look and aim    WASD: move, walk into a wall to dig    Left click: drop a bomb    Right click: kick it', VW / 2, VH / 2 + 16, F(14), '#fff'); tx('Esc: pause    T: change view', VW / 2, VH / 2 + 38, F(13), '#cdbfae'); }
  }

  /* ---------- hooks into the game (all of them do nothing unless a test match is running) ---------- */
  const _draw = draw; draw = function () { if (!live() || !me() || cv.style.display == 'none') { if (glc && glc.style.display != 'none') { glc.style.display = 'none'; document.body.classList.remove('tp3'); cv.style.cursor = ''; cv.style.position = cv.style.zIndex = cv.style.background = ''; } return _draw.apply(this, arguments); } if (glc.style.display == 'none') { glc.style.display = 'block'; document.body.classList.add('tp3'); cv.style.position = 'relative'; cv.style.zIndex = 1; cv.style.background = 'transparent'; } if (!GMAIN) GMAIN = g; const cu = top() && !paused && !G.over ? 'none' : ''; if (cv.style.cursor !== cu) cv.style.cursor = cu; if (G.over && TP.lock) document.exitPointerLock(); frame(); };
  const _upd = update; update = function (dt) {
    if (!live()) return _upd.apply(this, arguments); const p = me(), k = KEYS[0], s = Math.sin(TP.yaw), c = Math.cos(TP.yaw); const hi = top(); if (hi) TP.yaw += ((down.ArrowRight ? 1 : 0) - (down.ArrowLeft ? 1 : 0)) * dt * 2.2; let sx = (down[k.r] || !hi && down.ArrowRight ? 1 : 0) - (down[k.l] || !hi && down.ArrowLeft ? 1 : 0), fw = (down[k.u] || down.ArrowUp ? 1 : 0) - (down[k.d] || down.ArrowDown ? 1 : 0), m = sx || fw ? 1 : 0;
    if (!m && PADV) { sx = PADV.x; fw = -PADV.y; m = PADV.m; } const a = PAD.gp && PAD.gp.axes; if (a && a.length > 3) { if (Math.abs(a[2]) > .15) TP.yaw += a[2] * dt * 3; if (Math.abs(a[3]) > .15) TP.pitch = clamp(TP.pitch + a[3] * dt * 2, -.1, 1.15); }
    const jv = JOYV; if (jv) { const L = Math.hypot(jv.x, jv.y); m = L > .2 ? Math.max(.5, Math.min(1, (L - .2) / .55)) : 0; sx = jv.x / (L || 1); fw = -jv.y / (L || 1); JOYV = null; }
    const pv = PADV; PADV = m ? { x: s * fw + c * sx, y: -c * fw + s * sx, m } : null; if (PADV) { const l = Math.hypot(PADV.x, PADV.y) || 1; TP.face = [PADV.x / l, PADV.y / l]; } const hold = {}; for (const q of [k.u, k.d, k.l, k.r]) { hold[q] = down[q]; down[q] = false; }
    /* bombs only, and they come back by themselves: this is a test of the feel, not of the supplies */
    for (const q of G.ps) { for (const w in q.ammo) q.ammo[w] = 0; if (q.load) for (const w in q.load) q.load[w] = 0; } if (p) { p.base = 'bomb'; p.max = Math.max(p.max, 3); if (p.bsup !== undefined) p.bsup = 5; }
    try { rollTick(dt); return _upd.apply(this, arguments); } finally { PADV = pv; if (jv && !JOYV) JOYV = jv; for (const q in hold) down[q] = hold[q]; if (p && !hi) { const oc = Math.round(Math.atan2(s, -c) / (Math.PI / 4)) * Math.PI / 4; p.fx = Math.round(Math.sin(oc)); p.fy = Math.round(Math.cos(oc)); } }
  };
  /* fingers: one on the picture turns and tilts, two turn (twist) and zoom (pinch); the bomb button drops, and kicks where it is dragged */
  const FG = new Map();
  addEventListener('pointerdown', e => { if (live()) TP.tc = e.pointerType != 'mouse'; }, true); addEventListener('pointermove', e => { if (live() && e.pointerType == 'mouse' && (e.movementX || e.movementY)) TP.tc = false; }, true);
  cv.addEventListener('touchstart', e => { if (live()) e.preventDefault(); }, { passive: false });
  cv.addEventListener('pointerdown', e => { if (e.pointerType == 'mouse' || !can() || FG.size > 1) return; FG.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch (x) { } });
  cv.addEventListener('pointermove', e => { const f = FG.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1], o = [...FG].find(q => q[0] !== e.pointerId); f[0] = e.clientX; f[1] = e.clientY; if (!can()) return;
    if (!o) { TP.yaw += dx * .009; if (top()) TP.hp = clamp(TP.hp + dy * .005, .6, 1.45); else TP.pitch = clamp(TP.pitch + dy * .005, -.1, 1.15); return; }
    const [ox, oy] = o[1], a0 = Math.atan2(f[1] - dy - oy, f[0] - dx - ox), a1 = Math.atan2(f[1] - oy, f[0] - ox), l0 = Math.hypot(f[0] - dx - ox, f[1] - dy - oy), l1 = Math.hypot(f[0] - ox, f[1] - oy); let d = a1 - a0; d -= Math.round(d / 6.28318) * 6.28318; TP.yaw -= d; if (l0 > 20 && l1 > 20) TP.hd = clamp(TP.hd * l0 / l1, 8, 22); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, e => FG.delete(e.pointerId));
  const bigB = e => live() && top() && e.target.closest && e.target.closest('.tb[data-a="b"]');
  touchEl.addEventListener('pointerdown', e => { const b = bigB(e); if (!b) return; e.preventDefault(); e.stopPropagation(); const p = me(); audio(); if (!can() || !p.alive || TP.aim) return; try { b.setPointerCapture(e.pointerId); } catch (x) { } b.style.transform = 'scale(.92)'; const k = kickable(p), a = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, far: false, b: k, was: !!k }; if (!k) { const had = new Set(G.bombs); place(p); a.b = G.bombs.find(q => !had.has(q)) || null; } TP.aim = a; }, true);
  addEventListener('pointermove', e => { const a = TP.aim; if (!a || a.id !== e.pointerId) return; a.dx = e.clientX - a.x; a.dy = e.clientY - a.y; a.far = Math.hypot(a.dx, a.dy) > 16; }, true);
  const letGo = e => { const a = TP.aim; if (!a || a.id !== e.pointerId) return; const b = touchEl.querySelector('.tb[data-a="b"]'); if (b) b.style.transform = ''; if (e.type == 'pointerup' && can() && a.b && (a.was || a.far)) kickFree(me()); TP.aim = null; };
  addEventListener('pointerup', letGo, true); addEventListener('pointercancel', letGo, true);
  const css = document.createElement('style'); css.textContent = 'body.tp3 #c{touch-action:none}body.tp3 .tb:not([data-a="b"]){visibility:hidden}'; document.head.appendChild(css);
  const _kick = kick; kick = function (p) { return live() && p === me() ? kickFree(p) : _kick.apply(this, arguments); };
  const _bo = bombOut; bombOut = function (p) { if (live() && p === me()) return; return _bo.apply(this, arguments); }; /* your bombs never run out in the test */
  const _slot = slot; slot = function () { if (!live()) return _slot.apply(this, arguments); };
  function can() { return live() && !paused && !G.over && cv.style.display != 'none'; }
  function grab() { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { TP.free = true; }); } catch (e) { TP.free = true; } }
  addEventListener('mousemove', e => { if (TP.tc && live()) return; TP.mx = e.clientX; TP.my = e.clientY; if (top()) { if (!(e.buttons & 6)) TP.turn = 0; if (can() && TP.turn) { TP.yaw += (e.movementX || 0) * .006; TP.hp = clamp(TP.hp + (e.movementY || 0) * .004, .6, 1.45); } return; } if (!can() || !(TP.lock || TP.free)) return; const x = e.movementX || 0, y = e.movementY || 0; if (Math.abs(x) > 400 || Math.abs(y) > 400) return; TP.yaw += x * .0026; TP.pitch = clamp(TP.pitch + y * .0022, -.1, 1.15); });
  cv.addEventListener('mousedown', e => { if (!can() || TP.tc) return; e.preventDefault(); if (top()) { const p = me(); TP.mx = e.clientX; TP.my = e.clientY; audio(); if (e.button == 1) TP.turn = 1; else if (e.button == 2) { if (!kickFree(p)) TP.turn = 1; } else if (e.button == 0 && p && p.alive) place(p); return; } if (!TP.lock && !TP.free) { grab(); return; } const p = me(); if (!p || !p.alive) return; audio(); if (e.button == 2) kickFree(p); else if (e.button == 0) place(p); });
  cv.addEventListener('contextmenu', e => { if (live()) e.preventDefault(); }); cv.addEventListener('wheel', e => { if (can() && top()) TP.hd = clamp(TP.hd + Math.sign(e.deltaY) * 1.2, 8, 22); else if (can()) TP.dist = clamp(TP.dist + Math.sign(e.deltaY) * .3, 1.4, 5); }, { passive: true });
  document.addEventListener('pointerlockchange', () => { const was = TP.lock; TP.lock = document.pointerLockElement === cv; if (was && !TP.lock && !top() && can()) pauseOpen(); }); document.addEventListener('pointerlockerror', () => { TP.free = true; });
  addEventListener('keydown', e => { if (e.code != 'KeyT' || e.repeat || !G || TP.g !== G) return; /* T goes round: behind the imp, high and turning, normal view */ if (paused || G.over) return; if (!TP.on) { TP.on = true; setView('tp'); grab(); } else if (!top()) setView('top'); else { TP.on = false; TP.view = 'tp'; } });
  function setView(v) { TP.view = v; TP.turn = 0; decT = 0; if (v == 'top') { TP.free = false; TP.hint = performance.now() + 12000; if (TP.lock) document.exitPointerLock(); if (!TP.mx) { TP.mx = innerWidth / 2; TP.my = innerHeight / 3; } } }
  function stop() { TP.on = false; TP.g = null; if (glc) glc.style.display = 'none'; cv.style.position = cv.style.zIndex = cv.style.background = ''; }
  /* start a match for the test: Caves, you and 7 bots, no fog, no special events */
  TP.start = function (n, v) {
    if (!init()) { alert('This browser cannot show the 3D view.'); return false; } audio(); resizeView(); const b = S.bio, f = S.fog; S.bio = 'c'; S.fog = 0; try { newGame(n || 8, 1); } finally { S.bio = b; S.fog = f; } try { save(); } catch (e) { } if (!G.evPlan) evInit(); G.evPlan = []; G.subPlan = []; document.getElementById('menu').classList.add('hide'); cv.style.display = ''; musicNext(); touchUpdate();
    TP.g = G; TP.on = true; TP.free = false; TP.look = null; TP.aim = null; TP.face = null; TP.tc = LOW; FG.clear(); TP.part = []; TP.cd = undefined; old = null; TP.yaw = 0; TP.pitch = .3; for (const p of G.ps) { const d = dgOf(p.i); if (d) dgModel(d); } setView(v || 'tp'); if (!top()) grab(); return true;
  };
  TP.capC = capC; TP.kickFree = kickFree; TP.aimPoint = aimPoint; TP.kickable = kickable;
const bx = document.createElement('div'); bx.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:60;display:flex;gap:8px;flex-direction:column'; for (const [id, tx, v] of [['tpgo', '3RD PERSON TEST', 'tp'], ['tphi', 'TURNING CAMERA TEST', 'top']]) { if (LOW && v == 'tp') continue; const b = document.createElement('button'); b.id = id; b.textContent = tx; b.style.cssText = 'padding:12px 18px;font:bold 16px "Trebuchet MS",sans-serif;color:#1a1008;background:#ffd23f;border:2px solid #7a4d00;border-radius:8px;cursor:pointer'; b.onclick = () => TP.start(8, v); bx.appendChild(b); } document.body.appendChild(bx); setInterval(() => { bx.style.display = document.getElementById('menu').classList.contains('hide') ? 'none' : 'flex'; }, 250);
})();
