/* Emotes: five moves for each imp (approval, excitement, dance, disapproval, disgust), and the wheel they are picked from.
   Hold the emote key (T; Back on a controller; a button of its own on a phone), point, let go. Moving, digging, slapping or being thrown about ends an emote. Looks only: it changes nothing in the fight.
   An emote is told by two numbers on the imp: emN goes up by one for each emote, emK says which. They travel online with everything else about it; in the camp by the message 'ce'.
   The moves are written as angles over time (seconds) and made into a clip for the skeleton the first time an imp uses one; the feet are put on the ground by measuring, so a bent knee lowers the body. */
(() => {
  const NM = ['Approval', 'Excitement', 'Dance', 'Disapproval', 'Disgust'], PI2 = 6.28318, sin = Math.sin, abs = Math.abs;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, t) => { const u = cl((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const W = (t, hz, ph) => sin(PI2 * (hz * t + (ph || 0))), up = (t, hz, ph) => abs(sin(Math.PI * (hz * t + (ph || 0)))), bm = (t, a, b, e) => ss(a, a + (e || .25), t) * (1 - ss(b - (e || .25), b, t)), st = (t, hz) => Math.floor(t * hz), sq = (t, hz) => { /* from side to side with a stop at each end */ const v = W(t, hz); return cl(v * 2.6, -1, 1); };
  /* how upright each imp stands up for it (they walk bent), and how far its body pushes its arms out */
  const LIFT = { Diggler: .3, Sett: .45, Pinch: .15, Latch: .3, Skrrt: .1, Morbid: .15 }, WIDE = { Glutt: .4, Panzer: .3, Grudge: .3, Latch: .15 };
  /* the pose at one moment. Arms and legs: forward, out to the side, bent, (arms) forearm turned in. Body and head: down, to the side, turned */
  function Pose() { const o = {}, add = (b, x, z, y) => { const q = o[b] || (o[b] = [0, 0, 0]); q[0] += x || 0; q[1] += z || 0; q[2] += y || 0; }; const P = { o, y: 0, r: 0, x: 0,
    A: {}, arm(s, f, ou, b, i) { const q = P.A[s] || (P.A[s] = [0, 0, 0, 0]); q[0] += f; q[1] += ou || 0; q[2] += b || 0; q[3] += i || 0; }, arms(f, ou, b, i) { P.arm('R', f, ou, b, i); P.arm('L', f, ou, b, i); },
    leg(s, f, ou, k) { const g = s == 'R' ? 1 : -1; add('thigh' + s, -(f || 0), g * (ou || 0), 0); add('shin' + s, k || 0, 0, 0); add('foot' + s, (f || 0) - (k || 0), -g * (ou || 0), 0); }, legs(f, ou, k) { P.leg('R', f, ou, k); P.leg('L', f, ou, k); }, sit(k) { P.legs(k, .12, k * 1.9); },
    body(x, z, y) { add('spine', x * .5, (z || 0) * .5, (y || 0) * .5); add('chest', x * .5, (z || 0) * .5, (y || 0) * .5); }, head(x, z, y) { add('neck', x * .35, (z || 0) * .35, (y || 0) * .4); add('head', x * .65, (z || 0) * .65, (y || 0) * .6); },
    tail(x, z) { for (const [i, k] of [[0, .5], [1, .3], [2, .3]]) add('tail' + i, x * k, 0, (z || 0) * k); }, wing(a) { add('wingAR', 0, a, 0); add('wingAL', 0, -a, 0); add('wingBR', 0, a * .5, 0); add('wingBL', 0, -a * .5, 0); }, ear(x, z) { add('earR', x, z || 0, 0); add('earL', x, -(z || 0), 0); add('antR', x, z || 0, 0); add('antL', x, -(z || 0), 0); } }; return P; }
  /* [seconds, the move]. t: seconds since it began */
  const E = {
    Diggler: [
      [2.0, (P, t) => { P.arm('R', 1.75 + .15 * W(t, 2), .6, .75, -.1); P.arm('L', -.1, .5, .3, .9); P.head(.32 * up(t, 2) - .1, .08); P.body(-.08, .06); P.tail(.2, .5 * W(t, 1.5)); }],
      [2.2, (P, t) => { const j = up(t, 2.8); P.y = .24 * j; P.arms(2.7, .35, .5 + .5 * j); P.legs(.45 * j, .1, .8 * j); P.head(-.25); P.tail(-.4 * j, 0); P.ear(-.2 * j, .2); }],
      [4.8, (P, t) => { const a = W(t, 1.25), b = sq(t, .625); P.x = .12 * b; P.arm('R', 1.5 + 1.1 * a, .15, .7); P.arm('L', 1.5 - 1.1 * a, .15, .7); P.body(.15 + .08 * W(t, 2.5), .16 * b, .28 * a); P.sit(.22 + .16 * up(t, 2.5)); P.leg('R', .3 * Math.max(0, a), 0, .5 * Math.max(0, a)); P.leg('L', .3 * Math.max(0, -a), 0, .5 * Math.max(0, -a)); P.head(.1 * W(t, 2.5), -.12 * b); P.tail(.2, .7 * b); }],
      [2.2, (P, t) => { P.arm('R', 1.45, .15 + .42 * W(t, 2.6), 1.25); P.arm('L', -.15, .75, .1, 1.25); P.head(.05, 0, .42 * W(t, 1.5)); P.body(.12, -.05); P.tail(.1, .4); }],
      [2.2, (P, t) => { const s = .05 * W(t, 7); P.arms(1.5, .2, .35 + s, -.1); P.body(-.38, 0, .25); P.head(-.05 + s, .15, .85); P.leg('R', -.35, .05, .2); P.leg('L', .15, .05, .25); P.tail(-.5, 0); P.ear(.4, 0); }]],
    Skrrt: [
      [1.8, (P, t) => { const c = up(t, 3.4); P.arms(2.75, .1 + .5 * c, .25); P.body(-.12, .08 * W(t, 1.1)); P.head(-.2 + .12 * c); P.sit(.1 * c); P.tail(.2, .8 * W(t, 1.7)); }],
      [2.4, (P, t) => { const a = W(t, 3.2), sp = ss(1.35, 2.05, t); P.leg('R', .55 + .75 * a, 0, .7 + .7 * a); P.leg('L', .55 - .75 * a, 0, .7 - .7 * a); P.arm('R', -.9 * a, .2, 1.4); P.arm('L', .9 * a, .2, 1.4); P.body(.22, 0, .18 * a); P.y = .07 * up(t, 6.4) + .2 * bm(t, 1.35, 2.1); P.r = PI2 * sp; P.tail(-.6, .6 * a); }],
      [4.8, (P, t) => { const a = W(t, 2.5), s = sq(t, .4167); P.x = .2 * s; P.leg('R', .5 * a, .08, .35 + .3 * a); P.leg('L', -.5 * a, .08, .35 - .3 * a); P.arm('R', -.8 * a, .35, 1.1); P.arm('L', .8 * a, .35, 1.1); P.body(.2, .18 * s, .25 * a); P.head(-.1, -.2 * s, .3 * s); P.tail(-.2, .9 * s); }],
      [1.8, (P, t) => { const a = up(t, 2.6); P.arms(1.15, -.15 + .75 * a, .55, .55 - .5 * a); P.head(.05, 0, .5 * W(t, 2.2)); P.body(-.1); P.tail(0, .6 * W(t, 2.2)); }],
      [2.1, (P, t) => { const a = Math.max(0, W(t, 1.0)), b = Math.max(0, -W(t, 1.0)), z = .35 * W(t, 8); P.arm('R', 1.3 * a, .7, .5 + z * a); P.arm('L', 1.3 * b, .7, .5 + z * b); P.y = .16 * bm(t, 0, .4, .15); P.body(-.25, 0, .2 * (a - b)); P.head(.1, .2, .5 * (b - a)); P.sit(.18); P.tail(-.7, 0); }]],
    Grudge: [
      [2.0, (P, t) => { const k = up(t, 1.6); P.arm('R', .95, .1 + .55 * k, 1.5, .85 - .5 * k); P.arm('L', -.1, .5, .8); P.body(-.18 + .08 * k); P.head(-.1 + .5 * bm(t, 1.2, 1.9)); P.legs(0, .15, 0); }],
      [2.4, (P, t) => { const a = W(t, 1.7), s = .05 * W(t, 11); P.arms(.35, 1.25 + s, 1.0, -.9); P.body(-.3 + s, .14 * a); P.head(-.5 + s, .06); P.leg('R', .7 * Math.max(0, a), .15, 1.1 * Math.max(0, a)); P.leg('L', .7 * Math.max(0, -a), .15, 1.1 * Math.max(0, -a)); P.tail(-.3, .6 * a); }],
      [4.8, (P, t) => { const n = up(t, 2.5); P.head(-.35 + 1.0 * n, 0, .15 * sq(t, .4167)); P.body(.1 + .4 * n); P.arm('R', 2.3, .45, 1.0 - .4 * n); P.arm('L', .6, .35, 1.4); P.sit(.12 + .22 * n); P.legs(0, .2, 0); P.tail(-.3 + .5 * n, 0); }],
      [2.6, (P, t) => { P.arms(.85, -.05, .55, 1.25); P.head(.18, .05, .38 * W(t, .85)); P.body(-.08); const f = up(t, 2.4); P.leg('R', .18, .12, -.02); P.o.footR = [-.45 * f, 0, 0]; P.tail(.2, .7 * W(t, .85)); }],
      [2.0, (P, t) => { const b = bm(t, 0, .7, .3), h = bm(t, .6, 1.05, .12), w = bm(t, 1.1, 1.9, .2); P.body(-.3 * b + .5 * h); P.head(-.45 * b + .5 * h - .05 * w, 0, .25); P.arm('R', 1.2 * w, .3, 1.8 * w, .7 * w + .5 * w * W(t, 1.6)); P.arm('L', -.2, .4, .5); P.leg('L', .3 * h, 0, .3 * h); }]],
    Swoop: [
      [1.8, (P, t) => { P.head(.28 * up(t, 3.6) - .05, .1 * W(t, .8)); P.arms(.95, -.05, 1.3, .55); P.wing(.35 * W(t, 4)); P.body(.08); P.sit(.08 * up(t, 3.6)); }],
      [2.6, (P, t) => { const h = bm(t, .15, 2.4, .6); P.y = (.5 + .09 * W(t, 1.6)) * h; P.wing(.75 * W(t, 5) * (.4 + .6 * h)); P.arms(.7, .9, .4); P.legs(.5 * h + .15 * W(t, 2.4) * h, .12, 1.0 * h); P.head(-.3); P.body(-.12); P.tail(-.3, .5 * W(t, 1.6)); }],
      [4.8, (P, t) => { const f = up(t, 5), p = st(t, .4167) % 2, k = up(t, 2.5); if (p) { P.arms(.15, .5 + .75 * f, .5, -.1); P.wing(.5 * f); P.sit(.3 + .12 * f); P.head(.35 * k - .1, 0, 0); } else { P.arms(1.1, .15, 1.0 + .45 * f); P.head(-.15 + .3 * k, .2 * sq(t, 1.25)); P.sit(.12 + .1 * k); P.wing(.15); } P.body(.18, .1 * sq(t, 1.25), .2 * W(t, 1.25)); P.tail(-.4, 1.0 * W(t, 2.5)); }],
      [2.2, (P, t) => { P.arms(2.3, .1, 1.7, .55); P.head(.45, 0, .5 * W(t, 2)); P.body(.35, 0, .12 * W(t, 2)); P.sit(.38); P.wing(-.35); P.tail(.5, 0); }],
      [2.4, (P, t) => { const s = .045 * W(t, 9); P.arms(.95, -.12 + s, 1.0, 1.0); P.wing(-.55 + s); P.head(.15 + s, .12, -.8); P.body(-.18, s, -.3 + s); P.legs(.1, -.06, .2); P.tail(.4, .3); }]],
    Sett: [
      [2.4, (P, t) => { const b = bm(t, .1, 2.0, .6); P.body(.65 * b); P.head(.35 * b); P.arm('R', .75 * b, 0, .7 * b, 1.2 * b); P.arm('L', -.5 * b, .7 * b, .2); P.leg('L', -.25 * b, 0, .1 * b); P.tail(-.6 * b, 0); }],
      [2.2, (P, t) => { const j = bm(t, .55, 1.35, .3), c = bm(t, .1, .65, .25) + bm(t, 1.25, 1.7, .2); P.sit(.5 * c); P.y = .5 * j; P.r = PI2 * ss(.55, 1.35, t); P.arms(.6 + 2.0 * j, .6, .8 * (1 - j)); P.legs(.3 * j, .1, .7 * j); P.head(-.2); P.arms(1.8 * bm(t, 1.5, 2.2, .2), 0, 0); P.tail(-.5 * j, 0); }],
      [4.8, (P, t) => { const a = W(t, .833), b = W(t, .833, .25); P.x = .1 * a; P.body(.12 * b, -.38 * a, .2 * b); P.sit(.24); P.leg('R', 0, .14 * a, .14 * Math.max(0, a)); P.leg('L', 0, -.14 * a, .14 * Math.max(0, -a)); P.arm('R', 1.1 + .25 * b, .5 * a + .3, .5); P.arm('L', 1.1 + .25 * b, -.5 * a + .3, .5); P.head(0, .3 * a, .2 * a); P.tail(.1, -1.1 * a); }],
      [2.4, (P, t) => { const a = W(t, 1.6); P.arm('R', 1.3, .55 + .5 * a, .8); P.arm('L', 1.3, .55 - .5 * a, .8); P.head(.08, .1 * a, -.5 * a); P.body(-.1, 0, .15 * a); P.tail(.1, -.9 * a); }],
      [2.3, (P, t) => { P.arm('R', 1.35, -.05, 2.05, .4); P.arm('L', 1.25, .35 + .4 * W(t, 3), .9); P.body(-.22, 0, .15); P.head(-.12, .12, .5); P.leg('R', -.25, 0, .1); P.tail(-.5, .4); }]],
    Panzer: [
      [2.0, (P, t) => { const u = bm(t, .1, 1.8, .25); P.arm('R', 1.1 * u, .85 * u, 2.0 * u, .2 * u); P.arm('L', 0, -.05, 0); P.body(-.15 * u); P.head(-.1 * u + .28 * bm(t, .8, 1.4)); }],
      [2.6, (P, t) => { const a = sq(t, 1.15); P.body(-.05, .32 * a); P.head(-.25, -.2 * a); P.arm('R', 2.2 + .4 * a, .4, .7); P.arm('L', 2.2 - .4 * a, .4, .7); P.leg('R', .55 * Math.max(0, a), .2, .9 * Math.max(0, a)); P.leg('L', .55 * Math.max(0, -a), .2, .9 * Math.max(0, -a)); P.wing(.3 * abs(a)); P.tail(0, a); }],
      [5.2, (P, t) => { const n = st(t, 1.54) % 8, e = ss(0, .22, t % (1 / 1.54)), Q = [[1.4, 0, 0, 1.4, .4], [1.4, 1.4, 0, 0, -.4], [0, 1.4, 1.4, 1.4, 0], [1.4, 1.4, 1.4, 1.4, .5], [0, 1.4, 0, 0, -.5], [2.6, 0, 1.4, 1.4, 0], [1.4, 1.4, 2.6, 0, .4], [0, 0, 0, 0, -.4]], A = Q[(n + 7) % 8], B = Q[n], q = A.map((v, i) => v + (B[i] - v) * e); P.arm('R', q[0], .25, q[1]); P.arm('L', q[2], .25, q[3]); P.body(0, 0, q[4] * .7); P.head(0, 0, -q[4]); P.sit(.12 + .12 * (n % 2 ? e : 1 - e)); }],
      [2.8, (P, t) => { P.r = Math.PI * (ss(.1, .6, t) + ss(2.2, 2.7, t)); const b = bm(t, .3, 2.5, .35); P.arms(.85 * b, 0, .6 * b, 1.1 * b); P.head(-.15 * b, 0, .7 * bm(t, 1.0, 1.9, .3)); P.body(-.1 * b); }],
      [2.6, (P, t) => { const h = bm(t, .2, .95, .3) + bm(t, 1.1, 2.3, .35); P.body(.65 * h); P.head(.35 * h + .06 * W(t, 6) * h); P.arms(.55 * h, .25, .7 * h, .5 * h); P.sit(.3 * h); P.wing(-.2 * h); P.tail(-.5 * h, 0); }]],
    Galvic: [
      [2.0, (P, t) => { P.arms(1.15, .55, 1.35); P.head(.26 * up(t, 1.6) - .05); P.body(-.08); P.ear(.3 * W(t, 3), 0); P.legs(0, .1, 0); }],
      [2.2, (P, t) => { const z = W(t, 10), j = bm(t, 1.4, 2.0, .25); P.arms(.3 + 1.9 * j, 1.35 + .1 * z - .8 * j, .3 + .12 * z); P.body(-.15 + .04 * z, .05 * W(t, 9, .2)); P.head(-.3, .08 * z); P.legs(.4 * j, .18, .7 * j); P.y = .34 * j; P.ear(.45 * z, .3); P.tail(-.2, .4 * z); }],
      [4.8, (P, t) => { const w = i => W(t, .833, -.16 * i); P.arm('R', 0, 1.45 + .42 * w(0), 0, .55 * w(1)); P.arm('L', 0, 1.45 + .42 * w(5), 0, .55 * w(4)); P.body(0, .16 * w(2.5), 0); P.head(0, .3 * w(2.5), .15 * w(3)); P.sit(.16 + .12 * up(t, 1.667)); P.x = .08 * w(2); P.ear(0, .4 * w(3)); P.tail(0, .9 * w(4)); }],
      [2.3, (P, t) => { const a = W(t, 2.4); P.arm('R', 1.4, .2 + .3 * a, 1.4); P.arm('L', 1.4, .2 - .3 * a, 1.4); P.head(0, .12 * a, .3 * W(t, 1.2)); P.body(.15); P.ear(-.4, 0); }],
      [2.1, (P, t) => { P.arm('L', 1.6, -.1, 1.5, .75); P.arm('R', 1.35, .45, .2); P.head(.1, .15, -.55 + .16 * W(t, 6)); P.body(-.3, -.1, -.3); P.leg('L', -.3, 0, .15); P.ear(.7, -.2); }]],
    Glutt: [
      [2.4, (P, t) => { P.arm('R', .55 + .2 * W(t, 1.3), .1, .75, .75 + .3 * W(t, 1.3, .25)); P.arm('L', .55 - .2 * W(t, 1.3), .1, .75, .55); P.head(-.15 + .25 * up(t, 1.3)); P.body(-.18, .05 * W(t, 1.3)); }],
      [2.4, (P, t) => { const j = up(t, 2.2), c = up(t, 4.4); P.y = .13 * j; P.arms(1.35, .1 + .55 * c, .6, .4 - .3 * c); P.body(-.2 + .16 * j, .06 * W(t, 1.1)); P.head(-.2 + .12 * j); P.sit(.22 * (1 - j)); P.tail(-.3, .5 * W(t, 2.2)); }],
      [5.2, (P, t) => { const a = W(t, .77), b = W(t, .77, .25); P.arms(2.5 + .2 * b, .35, .35 + .2 * a); P.body(.26 * b - .05, .26 * a, 0); P.head(-.2 * b, -.25 * a); P.sit(.25 + .08 * b); P.x = .09 * a; P.tail(.2, .9 * b); P.r = PI2 * ss(3.4, 4.8, t); }],
      [2.3, (P, t) => { const k = up(t, 1.8); P.arms(.75 + .4 * k, .45, .5 * k); P.head(.1, 0, .4 * W(t, 1.35)); P.body(.08 + .06 * k, 0, -.1 * W(t, 1.35)); }],
      [2.6, (P, t) => { const h = bm(t, .5, 1.2, .25) + bm(t, 1.4, 2.4, .3); P.arm('R', 1.25, -.05, 1.9, .55); P.arm('L', .5, .05, .8, .7); P.body(.12 + .4 * h); P.head(.1 + .3 * h); P.sit(.14 + .2 * h); P.y = 0; P.tail(-.4 * h, 0); }]],
    Pinch: [
      [2.2, (P, t) => { const r = W(t, 4); P.arm('R', 1.0 + .14 * r, 0, .8, .6); P.arm('L', 1.0 - .14 * r, 0, .8, .6); P.body(.38, 0, .1 * W(t, .9)); P.head(-.2 + .2 * up(t, 1.8), .18 * W(t, .9)); P.sit(.16); P.tail(-.3, .9 * W(t, .9)); }],
      [2.4, (P, t) => { const a = W(t, 1.7), h = up(t, 3.4); P.y = .15 * h; P.leg('R', 1.0 * Math.max(0, a), .1, 1.2 * Math.max(0, a)); P.leg('L', 1.0 * Math.max(0, -a), .1, 1.2 * Math.max(0, -a)); P.arms(1.7, .1 + .45 * h, .8); P.head(-.15, .25 * a); P.body(.05, -.12 * a, .3 * a); P.tail(-.4, a); }],
      [5.0, (P, t) => { const s = sq(t, .4), k = up(t, 2.4), j = W(t, 6) * .2; P.x = .24 * s; P.body(.32, .2 * s, .3 * s); P.head(-.25, -.15 * s, -.55 * s); P.leg('R', .55 * k * (s > 0 ? 1 : .3), .1, .9 * k); P.leg('L', .55 * (1 - k) * (s < 0 ? 1 : .3), .1, .9 * (1 - k)); P.arm('R', 1.1 + .5 * s, .55, 1.3 + j); P.arm('L', 1.1 - .5 * s, .55, 1.3 - j); P.tail(-.3, -s); }],
      [2.2, (P, t) => { const u = bm(t, .1, 2.0, .3); P.arms(.35 * u, .75 * u, .9 * u, -.75 * u); P.head(.05, .28 * u, .35 * W(t, 1.4)); P.body(-.1 * u); P.y = 0; P.tail(.2, .4); }],
      [2.6, (P, t) => { const g = bm(t, .1, .9, .35), hold = ss(.7, 1.1, t) * (1 - ss(1.9, 2.05, t)); P.body(.55 * g - .22 * hold); P.sit(.4 * g); P.arm('R', .6 * g + 1.5 * hold, .15 + .35 * hold, .12 * W(t, 5) * hold); P.arm('L', -.2, .6, .6 * hold); P.head(.2 * g - .1 * hold, 0, -.75 * hold); P.tail(-.4, 0); }]],
    Switch: [
      [2.6, (P, t) => { const b = bm(t, .35, 2.2, .5), a = bm(t, 0, 2.3, .4); P.arm('R', .9 * a - .9 * b, 1.3 * a, .25); P.arm('L', -.3 * b, .15, .9 * b, .9 * b); P.body(.6 * b, 0, -.2 * a); P.head(.15 * b, 0, .15); P.leg('R', .45 * b, .1, 0); P.leg('L', -.15 * b, 0, .45 * b); P.tail(-.5 * b, 0); }],
      [2.6, (P, t) => { const e = ss(.1, 1.7, t), p = bm(t, 1.65, 2.5, .2); P.r = PI2 * 2 * e; P.arms(.1, 1.35 - .7 * p, .15); P.arms(2.0 * p, .1 * p, 0); P.y = .1 * bm(t, .2, 1.6, .3); P.leg('L', .3 * bm(t, .2, 1.6, .3), 0, .9 * bm(t, .2, 1.6, .3)); P.leg('R', .35 * p, .1, 0); P.body(-.2 * p); P.head(-.25 * p); }],
      [4.8, (P, t) => { const n = st(t, 1.667), e = ss(0, .16, t % .6), s = (n % 2 ? 1 : -1) * (2 * e - 1), k = st(t, .8333) % 2; P.arm('R', 1.35 + 1.1 * s, .55, .9 - .5 * s, k ? .4 : -.3); P.arm('L', 1.35 - 1.1 * s, .55, .9 + .5 * s, k ? .4 : -.3); P.body(-.05, .22 * s, .35 * s); P.head(-.1, -.3 * s, -.5 * s); P.leg('R', .25 * Math.max(0, s), .18, .4 * Math.max(0, s)); P.leg('L', .25 * Math.max(0, -s), .18, .4 * Math.max(0, -s)); P.x = .08 * s; P.tail(0, s); }],
      [2.2, (P, t) => { const u = bm(t, .15, 1.9, .3), c = ss(.6, 1.05, t); P.arm('R', 1.25 * u, (-.45 + 1.2 * c) * u, 1.35 * u, (1.0 - .7 * c) * u); P.arm('L', -.2, .7, .1, 1.1); P.head(-.12 * u, .32 * u, .12); P.body(-.08, -.1 * u, -.2 * u + .35 * c * u); }],
      [2.6, (P, t) => { const pk = bm(t, .95, 1.6, .2); P.arm('R', 1.45, -.05 + .3 * pk, 1.75, .5); P.arm('L', 1.45, -.05, 1.75, .5); P.body(-.15, 0, -.45); P.head(.22 - .2 * pk, 0, -.4 + .6 * pk); P.legs(.08, -.03, .2); P.tail(.4, .3); }]],
    Wick: [
      [1.9, (P, t) => { const c = bm(t, .05, .7, .25), o = bm(t, .55, 1.7, .22); P.arms(1.1 * c + 2.3 * o, .75 * o, 1.4 * c, .7 * c); P.sit(.35 * c); P.y = .14 * bm(t, .55, .95, .15); P.head(.2 * c - .3 * o); P.body(.25 * c - .15 * o); P.tail(-.4 * o, 0); }],
      [2.6, (P, t) => { const k = ss(0, 1.5, t) * (1 - ss(1.5, 1.6, t)), z = W(t, 9) * k, j = bm(t, 1.55, 2.25, .28); P.body(.3 * k + .07 * z - .2 * j, .08 * z); P.arms(.5 * k + 1.6 * j, .15 + 1.0 * j, 1.3 * k); P.sit(.4 * k); P.legs(.1 * j, .55 * j, 0); P.y = .5 * j; P.head(.2 * k - .3 * j, .1 * z); P.ear(.1 * z, .3 * j); P.tail(-.7 * j, z); }],
      [4.8, (P, t) => { const a = W(t, 2.92), f = W(t, 5), s = sq(t, .4167); P.leg('R', .75 * Math.max(0, a), .1, 1.15 * Math.max(0, a)); P.leg('L', .75 * Math.max(0, -a), .1, 1.15 * Math.max(0, -a)); P.y = .05 * up(t, 5.84); P.arm('R', 2.5 + .25 * f, .3 + .2 * a, .3 + .3 * f); P.arm('L', 2.5 - .25 * f, .3 - .2 * a, .3 - .3 * f); P.body(-.1, .2 * s, .15 * a); P.head(-.1, -.25 * s); P.tail(-.6, a); P.r = PI2 * (ss(2.0, 2.7, t) - ss(3.9, 4.6, t)); }],
      [2.2, (P, t) => { const a = W(t, 2.3); P.arms(-.15, .35 + .08 * W(t, 4.6), .5); P.leg('R', .7 * Math.max(0, a), .1, 1.0 * Math.max(0, a)); P.leg('L', .7 * Math.max(0, -a), .1, 1.0 * Math.max(0, -a)); P.body(.28, .1 * a); P.head(.05, 0, .4 * W(t, 1.15)); P.tail(-.5, a); }],
      [2.2, (P, t) => { const a = W(t, 3.2); P.arm('R', .85 + .45 * a, .05, .7, .7); P.arm('L', .85 - .45 * a, .05, .7, .7); P.body(-.12, 0, .2 * a); P.head(.4, .1 * a); P.sit(.12); P.leg('R', -.2, 0, .1); P.tail(-.4, a); }]],
    Latch: [
      [2.2, (P, t) => { const s = W(t, .9); P.arms(.9, -.1, .7, 1.35); P.body(.05, .2 * s); P.head(.12 * up(t, 1.8), .3 * s); P.sit(.06); P.tail(.4, .9 * s); }],
      [2.4, (P, t) => { const a = W(t, 2.1), h = up(t, 4.2); P.arm('R', 1.5 + .25 * a, .15, .75 - .75 * a); P.arm('L', 1.5 - .25 * a, .15, .75 + .75 * a); P.y = .1 * h; P.body(.25, 0, -.28 * a); P.head(-.25); P.legs(.2 * h, .1, .4 * h); P.tail(-.6, .5 * a); }],
      [5.0, (P, t) => { const w = i => W(t, .8, -.17 * i); P.legs(.3 + .22 * w(0), .1, .6 + .44 * w(0)); P.o.spine = [.35 * w(1), 0, 0]; P.o.chest = [.35 * w(2), 0, 0]; P.head(.42 * w(3)); P.arms(1.35 + .45 * w(3), .3, .3 + .4 * w(4)); P.tail(.8 * w(0), .3 * w(1)); P.r = .5 * W(t, .4); }],
      [2.6, (P, t) => { const b = bm(t, .05, 2.4, .35); P.arms(.85 * b, -.05, .55 * b, 1.25 * b); P.head(-.32 * b, .1, .85 * b); P.body(-.12 * b, 0, .3 * b); P.leg('L', .15, .1, .05); P.tail(.3, .6 * W(t, 1.2)); }],
      [2.3, (P, t) => { const k = bm(t, .15, 2.0, .3), z = W(t, 5); P.leg('R', (.7 + .18 * z) * k, .1 + .2 * z * k, (.35 + .3 * z) * k); P.arm('R', 0, .9 * k, .3); P.arm('L', .3, 1.1 * k, .3); P.body(-.2 * k, .12 * k); P.head(.35 * k, .1, -.15 * k); P.tail(-.6 * k, 0); }]],
    Morbid: [
      [2.8, (P, t) => { P.arms(1.05, .02 + .07 * up(t, .7), 1.35, .65); P.head(-.1 + .5 * bm(t, .5, 2.2, .7), .1); P.body(.12); P.tail(.2, .3 * W(t, .5)); }],
      [2.8, (P, t) => { const r = ss(.1, 1.3, t), z = up(t, 5) * ss(1.2, 1.5, t); P.arms(.2 + 2.0 * r, .55, .7 - .3 * r + .1 * z); P.body(.35 - .65 * r + .1 * z); P.head(.4 - .85 * r + .12 * z); P.sit(.3 * (1 - r) + .05 * z); P.tail(-.4 * r, 0); }],
      [5.2, (P, t) => { const s = sq(t, .77), k = up(t, 1.54); P.x = .1 * s; P.arm('R', 1.45, .15 + .4 * s, .45 + .3 * k); P.arm('L', 1.45, .15 - .4 * s, .45 + .3 * k); P.body(.12, .24 * s, .4 * s); P.head(.15, .45 * s, -.2 * s); P.leg('R', .4 * Math.max(0, s) * k, .15, .3 + .4 * Math.max(0, s) * k); P.leg('L', .4 * Math.max(0, -s) * k, .15, .3 + .4 * Math.max(0, -s) * k); P.legs(.12, 0, .1); P.tail(0, -.9 * s); }],
      [2.6, (P, t) => { const u = bm(t, .1, 2.4, .35); P.arm('R', 1.45 * u, .15, .25 * u); P.o.handR = [1.0 * u, 0, 0]; P.arm('L', 0, .15, .2); P.head(.18 * u, .12 * u, .32 * W(t, .75)); P.body(.1 * u); P.y = 0; }],
      [2.8, (P, t) => { const a = bm(t, .05, 1.0, .35), b = bm(t, .9, 2.6, .4); P.head(-.6 * a + .65 * b, .15 * b, 0); P.body(-.2 * a + .55 * b); P.arms(.1 * a + .5 * b, .2 * a, 0); P.arm('R', .12 * W(t, .9) * b, 0, 0); P.sit(.28 * b); P.tail(.5 * b, 0); P.ear(.5 * b, 0); }]]
  };
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const nm = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, arc = (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d < -.999) return [0, 0, 1, 0]; return nm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + d]); }, rot = (q, v) => mul(mul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]).slice(0, 3),
    rx = a => [sin(a / 2), 0, 0, Math.cos(a / 2)], rz = a => [0, 0, sin(a / 2), Math.cos(a / 2)], mix = (a, b, w) => { const g = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return nm(a.map((v, i) => v * g * (1 - w) + b[i] * w)); };
  /* the clip of one emote for one imp's model. The arms are pointed: the imps hold theirs in very different ways, and the same gesture has to come out on every one */
  function clip(M, name, k) {
    const K = M.emo || (M.emo = []); if (K[k]) return K[k]; const [d, f] = (E[name] || E.Diggler)[k], an = M.gl.an, N = Math.round(d * 20), q0 = an.idle.q[0], t0 = an.idle.t[0], bi = {}; an.bones.forEach((b, i) => bi[b] = i);
    const side = an.joint[bi.uarmR || 0][0] < 0 ? -1 : 1, o = { n: N, q: [], t: [], y: [], r: [], d };
    for (let i = 0; i < N; i++) { const t = i / (N - 1) * d, P = Pose(), Q = q0.slice(), w = ss(0, .22, t) * (1 - ss(d - .28, d, t)); f(P, t); const L = LIFT[name] || 0; P.body(-L); P.head(-L * .5);
      for (const b in P.o) { const j = bi[b]; if (j === undefined) continue; const [x, z, y] = P.o[b].map(v => v * w / 2), s = z * side; let q = Q.slice(j * 4, j * 4 + 4); q = mul([0, 0, sin(s), Math.cos(s)], q); if (y) q = mul([0, sin(y), 0, Math.cos(y)], q); q = mul([sin(x), 0, 0, Math.cos(x)], q); for (let c = 0; c < 4; c++) Q[j * 4 + c] = q[c]; }
      for (const S in P.A) { const u = bi['uarm' + S], e = bi['farm' + S], h = bi['hand' + S], k = S == 'R' ? side : -side; if (u === undefined || e === undefined || h === undefined) continue; const [F, U, B, I] = P.A[S], J = b => an.joint[b], w1 = nm([0, 1, 2].map(c => J(e)[c] - J(u)[c])), w2 = nm([0, 1, 2].map(c => J(h)[c] - J(e)[c]));
        const up_ = mul(rx(-F), rz(k * (U + (WIDE[name] || 0) * cl(1.2 - abs(F) * .5, 0, 1) * cl(1 - abs(U), 0, 1)))), du = rot(up_, [0, -1, 0]), df = rot(mul(up_, mul(rx(-B), rz(-k * I))), [0, -1, 0]), Ru = arc(w1, du), Rf = arc(w2, df), Rl = mul([-Ru[0], -Ru[1], -Ru[2], Ru[3]], Rf);
        for (const [b, q] of [[u, Ru], [e, Rl], [h, [0, 0, 0, 1]]]) { const m = mix(Q.slice(b * 4, b * 4 + 4), q, w); for (let c = 0; c < 4; c++) Q[b * 4 + c] = m[c]; } }
      o.q.push(Q); o.t.push([t0[0] + P.x * w, t0[1], t0[2]]); o.y.push(P.y * w); o.r.push(P.r); }
    /* the lower foot stands on the ground */
    const low = (c, t) => { dgPose(M, c, t); const g = M.gl.G; let m = 9; for (const b of ['footR', 'footL']) { const j = bi[b]; if (j === undefined) continue; const J = an.joint[j]; m = Math.min(m, g[j * 12 + 4] * J[0] + g[j * 12 + 5] * J[1] + g[j * 12 + 6] * J[2] + g[j * 12 + 7]); } return m; };
    const h = low({ n: 1, q: [q0], t: [t0] }, 0), dy = o.q.map((q, i) => h - low({ n: 1, q: [q], t: [o.t[i]] }, 0)); dy.forEach((v, i) => o.t[i][1] += v); return K[k] = o;
  }
  /* the 3D view asks what an imp plays now. a: what the view remembers of this imp; no: it is doing something else */
  function step(a, p, now, no) {
    const n = p.emN | 0; if (a.en === undefined) a.en = n; if (n !== a.en) { a.en = n; a.ew = now; a.em = 0; } if (a.ew && now - a.ew > 1500) a.ew = 0;
    if (a.ew && !no) { a.em = now; a.ek = cl(p.emK | 0, 0, 4); a.ew = 0; } if (a.em && no) a.em = 0; if (!a.em) return null;
    const d = (E[CHARS[CHR[p.i]].n] || E.Diggler)[a.ek][0], s = (now - a.em) / 1000; if (s >= (a.ek == 2 ? d * 6 : d)) { a.em = 0; return null; } return { k: a.ek, t: s % d / d };
  }
  function at(M, p, e) { const c = clip(M, CHARS[CHR[p.i]].n, e.k), f = Math.min(e.t * c.n, c.n - 1.001), i = Math.floor(f), g = f - i; return { c, t: f / c.n, y: c.y[i] + (c.y[i + 1] - c.y[i]) * g, r: c.r[i] + (c.r[i + 1] - c.r[i]) * g }; }

  /* ---------- playing one ---------- */
  let last = 0; const show = (p, k) => { p.emK = k; p.emN = (p.emN | 0) + 1; };
  function play(k) {
    const p = MYP(), n = performance.now(); if (!can() || !(k >= 0 && k < 5) || n - last < 400) return; last = n;
    if (G.cmp && !ONM.active) { show(p, k); srvSend({ ctl: 'ce', k }); } else if (ONM.active && ONM.guest) { const h = ONL.peers[0]; if (h) oSend(h, { t: 'em', v: k }, true); } else show(p, k);
  }
  /* the match hears it from a player's page */
  const HT = new WeakMap(); function heard(p, k) { const n = performance.now(); if (!p || !p.alive || !(k >= 0 && k < 5) || k % 1 || n - (HT.get(p) || -999) < 300) return; HT.set(p, n); show(p, k); }

  /* ---------- the wheel ---------- */
  const FACE = (m, e) => '<path d="M-9-7C-13-10-14-15-12-18-8-16-6-13-5-10M9-7C13-10 14-15 12-18 8-16 6-13 5-10" fill="#e9d3a8"/><path d="M-10-3C-17-6-20-4-21-1-17 2-13 3-10 2M10-3C17-6 20-4 21-1 17 2 13 3 10 2" fill="#a8482c"/><ellipse rx="11" ry="12" fill="#c65b36"/>' + e + m,
    eye = (l, r) => '<g stroke="#1a0c06" stroke-width="2.2" stroke-linecap="round" fill="none">' + l + r + '</g>', dot = '<circle cx="-4.5" cy="-2" r="2" fill="#ffd23f"/><circle cx="4.5" cy="-2" r="2" fill="#ffd23f"/>', M_ = (d, f) => '<path d="' + d + '" stroke="#1a0c06" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="' + (f || 'none') + '"/>';
  const ART = [
    FACE(M_('M-5 4C-2 8 2 8 5 4'), dot) + '<path d="M12 10l4 4 7-9" fill="none" stroke="#7dea6a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
    FACE(M_('M-6 3C-5 11 5 11 6 3Z', '#ffd9a0'), eye('<path d="M-7-1l2.500-3 2.500 3"/>', '<path d="M2-1l2.500-3 2.500 3"/>')) + '<g stroke="#ffd23f" stroke-width="2.600" stroke-linecap="round"><path d="M0-21v-5M-17-18l-3-4M17-18l3-4"/></g>',
    FACE(M_('M-4 5C-1 7 2 7 5 3'), eye('<path d="M-7-2h4"/>', '<path d="M3-2h4"/>')) + '<g fill="#ffd23f"><path d="M17-20l9-2v4l-7 1.500V-6h-2z"/><ellipse cx="16" cy="-5.500" rx="3.200" ry="2.400"/></g>',
    FACE(M_('M-5 7C-2 3 2 3 5 7'), dot + eye('<path d="M-8-7l6 2.500"/>', '<path d="M8-7l-6 2.500"/>')) + '<path d="M13 6l9 9M22 6l-9 9" stroke="#ff5a4a" stroke-width="3.400" stroke-linecap="round"/>',
    FACE(M_('M-6 5q1.500-2.500 3 0t3 0 3 0') + '<path d="M0 5.500h5v4.500a2.500 2.500 0 0 1-5 0z" fill="#8fd45a" stroke="#1a0c06" stroke-width="1.400"/>', eye('<path d="M-7-4l4 2-4 2"/>', '<path d="M7-4l-4 2 4 2"/>'))];
  const css = document.createElement('style'); css.textContent = `#emw{position:fixed;inset:0;z-index:880;display:none;pointer-events:none}#emw.on{display:block}#emw.tap{pointer-events:auto;touch-action:none}
#emw svg{position:absolute;width:340px;height:340px;transform:translate(-50%,-50%);overflow:visible;filter:drop-shadow(0 6px 16px rgba(0,0,0,.6))}#emw .w{fill:rgba(26,19,16,.93);stroke:#5d4636;stroke-width:2}#emw g.on .w{fill:rgba(104,40,14,.97);stroke:#ff9a3c;stroke-width:3}
#emw text{font:400 13px 'Rocker','New Rocker',serif;fill:#e3d3bb;text-anchor:middle;paint-order:stroke;stroke:#000;stroke-width:3px}#emw g.on text{fill:#ffd27a}#emw .hub{fill:#1b1310;stroke:#e8832f;stroke-width:2.5}
#emb{display:none}body.touch.land #emb{display:flex;position:fixed;left:8px;top:calc(var(--emt,112px) + 0px);z-index:7;width:44px;height:44px;box-sizing:border-box;padding:0;align-items:center;justify-content:center;border-radius:10px;background:rgba(20,16,14,.5);border:2px solid rgba(226,206,180,.3);pointer-events:auto;touch-action:none}body.touch.land #emb.no{display:none}#emb svg{width:32px;height:32px;pointer-events:none}`; document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'emw'; { let h = '<svg viewBox="-150 -150 300 300">'; for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180, w = 34.6 * Math.PI / 180, pt = (r, x) => (r * Math.cos(x)).toFixed(1) + ' ' + (r * sin(x)).toFixed(1), R = 96; h += `<g data-e="${i}"><path class="w" d="M${pt(44, a - w)}A44 44 0 0 1 ${pt(44, a + w)}L${pt(146, a + w)}A146 146 0 0 0 ${pt(146, a - w)}Z"/><g transform="translate(${(R * Math.cos(a)).toFixed(1)} ${(R * sin(a) - 7).toFixed(1)}) scale(1.25)">${ART[i]}</g><text x="${(R * Math.cos(a)).toFixed(1)}" y="${(R * sin(a) + 27).toFixed(1)}">${NM[i]}</text></g>`; } h += '<circle class="hub" r="38"/><text y="5" style="font-size:15px">Emote</text></svg>'; box.innerHTML = h; } document.body.appendChild(box);
  const svg = box.firstChild, ws = [...box.querySelectorAll('[data-e]')], btn = document.createElement('button'); btn.id = 'emb'; btn.title = 'Emotes'; btn.setAttribute('aria-label', 'Emotes'); btn.innerHTML = '<svg viewBox="-24 -24 48 48">' + FACE(M_('M-6 3C-5 11 5 11 6 3Z', '#ffd9a0'), dot) + '</svg>'; document.getElementById('touch').appendChild(btn);
  let how = '', pick = -1, cx = 0, cy = 0, vx = 0, vy = 0, mx = -1, my = -1;
  const can = () => { try { const p = MYP(); return !!(G && !G.over && !G.cine && !G.hold && !paused && !pzSoft && !PK && !binding && !padBind && !CMPW && p && p.human && p.alive && !ghMe() && document.getElementById('menu').classList.contains('hide') && !document.querySelector('#opt.on,#camp.on,#loadp.on,#cwin.on,#res.on')); } catch (e) { return false; } };
  const mark = k => { if (k === pick) return; pick = k; ws.forEach((g, i) => g.classList.toggle('on', i === k)); if (k >= 0) try { uiSnd('hover'); } catch (e) { } }, dir = (x, y, m) => mark(Math.hypot(x, y) < m ? -1 : Math.floor(((Math.atan2(y, x) * 180 / Math.PI + 90 + 36 + 720) % 360) / 72));
  function open(h, x, y) { if (how || !can()) return false; how = h; pick = 0; mark(-1); vx = vy = 0; const s = Math.min(1, (Math.min(innerWidth, innerHeight) - 12) / 340), r = 170 * s; cx = cl(x, r, innerWidth - r); cy = cl(y, r, innerHeight - r); svg.style.left = cx + 'px'; svg.style.top = cy + 'px'; svg.style.width = svg.style.height = 340 * s + 'px'; box.classList.toggle('tap', h == 'tap'); box.classList.add('on'); return true; }
  function shut(go) { if (!how) return; how = ''; box.classList.remove('on'); if (go && pick >= 0) play(pick); }
  const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; if (how != 'key') return; vx += e.movementX || 0; vy += e.movementY || 0; const L = Math.hypot(vx, vy); if (L > 120) { vx *= 120 / L; vy *= 120 / L; } dir(vx, vy, 26); }, true);
  addEventListener('keydown', e => { if (how == 'key' && /^Digit[1-5]$/.test(e.code)) { eat(e); mark(+e.code[5] - 1); shut(1); return; } if (how && e.code == 'Escape') { eat(e); shut(0); } }, true);
  addEventListener('keydown', e => { if (e.repeat || !KEYS[0].em || e.code !== KEYS[0].em || typing(e) || e.ctrlKey || e.metaKey) return; const m = mx >= 0 && !document.pointerLockElement; open('key', m ? mx : innerWidth / 2, m ? my : innerHeight / 2); });
  addEventListener('keyup', e => { if (how == 'key' && e.code === KEYS[0].em) shut(1); });
  addEventListener('blur', () => shut(0)); addEventListener('mousedown', e => { if (how == 'key') { eat(e); if (e.button == 0) shut(1); } }, true);
  btn.onpointerdown = e => { eat(e); if (how) shut(0); else open('tap', innerWidth / 2, innerHeight / 2); };
  box.onpointerdown = e => { eat(e); const g = e.target.closest && e.target.closest('[data-e]'); mark(g ? +g.dataset.e : -1); shut(1); };
  /* the controller: hold the button, point with a stick, let go. true: the sticks are the wheel's for now */
  function pad(on, dn, x, y, x2, y2, dz) { if (how == 'pad') { if (!on) shut(0); else if (!dn) shut(1); else { if (Math.hypot(x, y) < dz) { x = x2; y = y2; } if (Math.hypot(x, y) > Math.max(.4, dz)) dir(x, y, .1); } } else if (on && dn && !pad.w) open('pad', innerWidth / 2, innerHeight / 2); pad.w = dn; return how == 'pad'; }
  setInterval(() => { if (how && !can()) shut(0); const b = document.getElementById('phpz'); btn.classList.toggle('no', !can() && !how); if (b && b.getClientRects().length) btn.style.setProperty('--emt', Math.round(b.getBoundingClientRect().bottom + 8) + 'px'); }, 250);
  window.EMO = { step, at, clip, play, heard, show, pad, names: NM, moves: E, get open() { return how; }, get pick() { return pick; } };
})();
