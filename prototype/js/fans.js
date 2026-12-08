// 読みこみ：二本の扇（藍地に金の青海波／朱地に金砂子）が、画面の中央で交差したまま、読みこみに合わせて開いていく。
// 読みこみが終わると、二本は互いの前を横切って左右へ払われ、その向こうに页面が現れる。
// 扇は手描き風の Canvas：親骨（漆）・中骨・折り目ごとの陰・金の縁・要（かなめ）。画像は使わない（読みこみ前に出せるように）

import { viewDPR } from './seasons.js';
const TAU = Math.PI * 2;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const easeOut = t => 1 - (1 - t) ** 3;

// 扇面の柄を一枚の正方形に描いておく（開いた扇の形に合わせて、要を中心に）
function leafArt(kind, R){
  const s = Math.ceil(R * 2.1), c = document.createElement('canvas'); c.width = c.height = s;
  const x = c.getContext('2d'), o = s / 2;
  if (kind === 'ai') {
    const g = x.createRadialGradient(o, o, R * .3, o, o, R); g.addColorStop(0, '#2c3d6b'); g.addColorStop(1, '#1b2648');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    // 青海波：金の細い線で
    const w = R * .095; x.strokeStyle = 'rgba(214,182,112,.55)'; x.lineWidth = Math.max(.8, R * .0045);
    for (let row = 0, y = 0; y < s + w; row++, y += w * .5) for (let cx = (row % 2) * w; cx < s + w; cx += w * 2) {
      for (let k = 1; k <= 3; k++) { x.beginPath(); x.arc(cx, y, w * k / 3, Math.PI, TAU); x.stroke(); }
    }
    // 上から霞の金
    const h = x.createLinearGradient(0, 0, 0, s); h.addColorStop(0, 'rgba(201,164,92,.0)'); h.addColorStop(.55, 'rgba(201,164,92,.0)'); h.addColorStop(.62, 'rgba(214,182,112,.55)'); h.addColorStop(.7, 'rgba(201,164,92,0)');
    x.fillStyle = h; x.fillRect(0, 0, s, s);
  } else {
    const g = x.createRadialGradient(o, o, R * .3, o, o, R); g.addColorStop(0, '#c8473a'); g.addColorStop(1, '#a5302a');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    // 金砂子：大小の金箔
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) {
      const a = rnd() * TAU, r = R * (.35 + .65 * Math.sqrt(rnd())), px = o + Math.cos(a) * r, py = o + Math.sin(a) * r, z = R * (rnd() < .08 ? .018 : .006) * (.5 + rnd());
      x.fillStyle = `rgba(${220 + rnd() * 25 | 0},${180 + rnd() * 30 | 0},${100 + rnd() * 30 | 0},${.45 + rnd() * .5})`;
      x.save(); x.translate(px, py); x.rotate(rnd() * TAU); x.fillRect(-z, -z * .6, z * 2, z * 1.2); x.restore();
    }
    // 白い雲の帯（すやり霞）
    // すやり霞：端の丸い白い帯を二筋、扇の弧に沿って
    x.strokeStyle = 'rgba(246,240,226,.92)'; x.lineCap = 'round';
    for (const [a0, a1, rr, lw] of [[-2.55, -1.75, .74, .075], [-1.45, -.75, .58, .06], [-2.2, -1.95, .58, .05]]) {
      x.lineWidth = R * lw; x.beginPath(); x.arc(o, o, R * rr, a0, a1); x.stroke();
    }
  }
  return c;
}

export function createFans(host, { kinds = ['ai', 'shu'] } = {}){
  const cv = document.createElement('canvas'); cv.className = 'fans'; host.appendChild(cv);
  let ctx = cv.getContext('2d');
  let W, H, D, R, arts, spr = null;
  function size(){ W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight; D = viewDPR();
    cv.width = W * D; cv.height = H * D; R = Math.min(W * .34, H * .42); arts = kinds.map(k => leafArt(k, R)); if (spr) prep(); }
  size(); addEventListener('resize', size);

  const OPEN = 2.15, N = 18;        // 全開で約 123°、折り目は 18
  function fan(art, px, py, dir, open, flip, shadow = true){
    const r0 = R * .36, a0 = dir - open / 2, st = open / N, full = OPEN / N, f0 = dir - OPEN / 2;
    ctx.save(); ctx.translate(px, py);
    // 影：扇全体の形
    if (shadow) { ctx.save(); ctx.shadowColor = 'rgba(30,26,20,.28)'; ctx.shadowBlur = R * .08; ctx.shadowOffsetY = R * .03;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(0, 0, R, a0, a0 + open); ctx.arc(0, 0, r0, a0 + open, a0, true); ctx.closePath(); ctx.fill(); ctx.restore(); }
    // 中骨（扇面の下から覗く部分）
    ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = Math.max(1, R * .012); ctx.lineCap = 'round';
    for (let i = 0; i <= N; i++) { const a = a0 + st * i; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * .06, Math.sin(a) * R * .06); ctx.lineTo(Math.cos(a) * r0 * 1.02, Math.sin(a) * r0 * 1.02); ctx.stroke(); }
    // 扇面：折り目ごとに柄を回して描き、山折り・谷折りの陰をつける
    for (let i = 0; i < N; i++) {
      const s0 = a0 + st * i, s1 = s0 + st;
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, s0, s1); ctx.arc(0, 0, r0, s1, s0, true); ctx.closePath(); ctx.clip();
      ctx.save(); ctx.rotate(s0 - (f0 + full * i)); ctx.drawImage(art, -art.width / 2, -art.height / 2); ctx.restore();
      const m = (s0 + s1) / 2, gx = Math.cos(m + Math.PI / 2), gy = Math.sin(m + Math.PI / 2), w = R * Math.sin(st / 2) * .9;
      const g = ctx.createLinearGradient(-gx * w + Math.cos(m) * R * .7, -gy * w + Math.sin(m) * R * .7, gx * w + Math.cos(m) * R * .7, gy * w + Math.sin(m) * R * .7);
      const lite = (i % 2 === 0) !== flip;
      g.addColorStop(0, lite ? 'rgba(255,248,230,.16)' : 'rgba(20,14,10,.2)'); g.addColorStop(1, lite ? 'rgba(20,14,10,.06)' : 'rgba(255,248,230,.06)');
      ctx.fillStyle = g; ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.restore();
    }
    // 金の縁（外と内）
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = Math.max(1.5, R * .012);
    ctx.beginPath(); ctx.arc(0, 0, R - ctx.lineWidth / 2, a0, a0 + open); ctx.stroke();
    ctx.lineWidth = Math.max(1, R * .006); ctx.beginPath(); ctx.arc(0, 0, r0, a0, a0 + open); ctx.stroke();
    // 親骨：漆の黒、扇面の端まで
    ctx.strokeStyle = '#21160f'; ctx.lineWidth = Math.max(2, R * .03);
    for (const a of [a0, a0 + open]) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * .02, Math.sin(a) * R * .02); ctx.lineTo(Math.cos(a) * R * .99, Math.sin(a) * R * .99); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,240,210,.25)'; ctx.lineWidth = Math.max(.6, R * .005);
    for (const a of [a0, a0 + open]) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * .05, Math.sin(a) * R * .05); ctx.lineTo(Math.cos(a) * R * .97, Math.sin(a) * R * .97); ctx.stroke(); }
    // 要
    ctx.fillStyle = '#c9a45c'; ctx.beginPath(); ctx.arc(0, 0, R * .035, 0, TAU); ctx.fill();
    ctx.fillStyle = '#21160f'; ctx.beginPath(); ctx.arc(0, 0, R * .014, 0, TAU); ctx.fill();
    ctx.restore();
  }

  let p = 0, shown = 0, t0 = performance.now(), raf = 0, out = null;
  // 開いている間の扇の置き方（要の位置・向き）
  const pose = (bob = 0) => {
    const cx = W / 2, cy = H * .54, dx = R * .16, y = cy + R * .42;
    return { cx, oy: cy - R * .1, A: { x: cx + dx, y, a: -Math.PI / 2 - .8 - bob }, B: { x: cx - dx, y, a: -Math.PI / 2 + .8 + bob } };
  };
  function frame(now){
    shown += (p - shown) * .08;
    const t = (now - t0) / 1000, open = .18 + (OPEN - .18) * ease(Math.min(1, shown)), { A, B } = pose(Math.sin(t * 1.6) * .015);
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H);
    fan(arts[1], B.x, B.y, B.a, open, true);   // 藍が手前
    fan(arts[0], A.x, A.y, A.a, open, false);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  // 退場：開ききった扇を一本ずつ画像にして、あとは GPU の transform だけで動かす。
  // 主スレッドがその間に重い仕事（页面の描画など）をしても、動きは止まらない。
  // 動きは一続き：寄ってくるように大きくなりながら、そのまま振り抜けて交差し、左右の下へ去る。
  // 退場用の絵は最初に用意しておく（退場の瞬間に描くと一瞬止まるため）。
  // 影はぼかしが重いので 1/4 の大きさで描いて引き伸ばす。描いた直後に一度読み出して、その場で描画を済ませる
  function prep(){
    const P = pose(), half = R * 1.2, res = Math.min(D * 1.35, 1700 / (half * 2)), S = Math.ceil(half * 2 * res);
    const make = (art, q, flip) => {
      const c = document.createElement('canvas'); c.width = c.height = S; c.className = 'sp';
      c.style.width = c.style.height = half * 2 + 'px'; c.style.transformOrigin = '50% 50%';
      c.style.left = (q.x - half) + 'px'; c.style.top = (q.y - half) + 'px';
      const sh = document.createElement('canvas'), sr = res / 4, ss = Math.ceil(half * 2 * sr); sh.width = sh.height = ss;
      const sx = sh.getContext('2d'); sx.setTransform(sr, 0, 0, sr, half * sr, half * sr);
      sx.shadowColor = 'rgba(30,26,20,.28)'; sx.shadowBlur = R * .08 * sr; sx.shadowOffsetY = R * .03 * sr; sx.fillStyle = 'rgba(0,0,0,.25)';
      const a0 = q.a - OPEN / 2; sx.beginPath(); sx.arc(0, 0, R, a0, a0 + OPEN); sx.arc(0, 0, R * .36, a0 + OPEN, a0, true); sx.closePath(); sx.fill();
      const keep = ctx; ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(sh, 0, 0, S, S);
      ctx.setTransform(res, 0, 0, res, half * res, half * res); fan(art, 0, 0, q.a, OPEN, flip, false);
      ctx.getImageData(0, 0, 1, 1); ctx = keep; return c;
    };
    spr = { P, half, B: make(arts[1], P.B, true), A: make(arts[0], P.A, false) };
  }
  prep();

  function exit(){
    if (out) return out;
    cancelAnimationFrame(raf);
    const { P, A: sA, B: sB } = spr;
    host.appendChild(sB); host.appendChild(sA); cv.style.visibility = 'hidden';
    const DUR = 1450, n = 28, sm = (a, b, u) => { const v = Math.min(1, Math.max(0, (u - a) / (b - a))); return v * v * (3 - 2 * v); };
    const kf = (q, sgn) => Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      const sc = 1 + .95 * (1 - (1 - Math.min(1, u / .5)) ** 2) + .45 * sm(.35, 1, u);   // 大きく → さらに少し
      const r = 2.05 * sm(.22, .95, u) ** 1.25;                                            // 振り抜け（大きくなる途中から）
      const d = sm(.38, 1, u) ** 2;                                                         // 去る（加速）
      const px = q.x + sgn * W * .62 * d, py = q.y + H * .48 * d;
      const X = P.cx + sc * (px - P.cx) - q.x, Y = P.oy + sc * (py - P.oy) - q.y;      // 画面中央を中心に拡大
      return { offset: u, transform: `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) rotate(${(sgn * r).toFixed(4)}rad) scale(${sc.toFixed(4)})` };
    });
    const opt = { duration: DUR, easing: 'linear', fill: 'forwards' };
    const an = [sA.animate(kf(P.A, 1), opt), sB.animate(kf(P.B, -1), opt)];
    requestAnimationFrame(() => host.classList.add('out'));
    // 念のため：裏のタブなどで動きが止まっても、時間が来たら必ず消す
    out = Promise.race([Promise.all(an.map(a => a.finished)), new Promise(r => setTimeout(r, DUR + 1200))]).then(() => host.remove());
    return out;
  }
  return {
    progress(v){ p = Math.max(p, Math.min(1, v)); },
    exit,
  };
}
