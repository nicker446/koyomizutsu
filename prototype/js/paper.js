// 紙の地：季節の色 → 墨の滲み → 和紙の質感（正片叠底）を、一枚の低解像度キャンバスにまとめて描く。
// 墨は紙の「下」に入るので、滲みの上にも紙の繊維とむらが乗り、色が紙に染みたように見える（上に貼った色にならない）。
// 変化があるときだけ描き直す。止まっているときは何もしない。
// 首页と商品页で同じものを使い、同じ CSS の代替（.paper の背景）を敷く → 页面を移っても地は一続き。

const S = 96;   // 一つの滲みを計算する場の大きさ

function hash(x, y, s){ let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s){
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s){ let t = 0, a = .5, f = 1; for (let o = 0; o < 4; o++) { t += a * vnoise(x * f, y * f, s + o * 17); a *= .5; f *= 2.03; } return t / .9375; }

function field(seed){
  // D：中心からの距離を、ゆるいうねりで歪めたもの（墨の前線はこれに沿って進む）。縁のぎざぎざは小さく、やわらかく
  const D = new Float32Array(S * S), Gr = new Float32Array(S * S), lob = 2 + seed % 3, ph = seed * 1.7;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const nx = x / S * 2 - 1, ny = y / S * 2 - 1, r = Math.hypot(nx, ny), th = Math.atan2(ny, nx), i = y * S + x;
    D[i] = r * (1 + (fbm(nx * 1.3 + 7, ny * 1.3 + 3, seed) - .5) * .7 + Math.sin(th * lob + ph) * .06 + (fbm(nx * 5, ny * 5, seed + 5) - .5) * .08);
    Gr[i] = .84 + .16 * fbm(nx * 12, ny * 12, seed + 9);
  }
  return { D, Gr };
}
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

export function createPaper(canvas, texSrc){
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, q = 1, dirty = true;
  const tex = new Image(); let texOk = false;
  tex.onload = () => { texOk = true; dirty = true; }; tex.src = texSrc;
  function size(){ W = innerWidth; H = innerHeight; q = Math.min(1, 1000 / Math.max(W, H)); canvas.width = Math.ceil(W * q); canvas.height = Math.ceil(H * q); dirty = true; }
  size(); addEventListener('resize', size);

  let col = 'rgb(240,234,222)', glow = null, inkK = 1;
  const blooms = []; let seedN = 1;

  function bloom(x, y, { r = 220, rgb = [80, 80, 76], a = .3, grow = 3, life = 11 } = {}){
    if (blooms.length >= 8) blooms.shift();
    const seed = (seedN++ * 97 + Math.floor(Math.random() * 1e4)) % 9973, c = document.createElement('canvas'); c.width = c.height = S;
    blooms.push({ x, y, r, rgb, a, grow, life, t0: performance.now(), f: field(seed), c, cx: c.getContext('2d'), img: null, done: false, rot: Math.random() * 6.283 });
  }
  function paint(b, t){
    // 前線 g：はじめ速く、だんだん遅く（拡散）。縁は幅 e でやわらかく消え、乾くにつれ縁に薄い水際が出る
    const g = .9 * (1 - Math.exp(-t / (b.grow * .42))), dry = sm(t / (b.grow * 1.3)), e = .2;
    const { D, Gr } = b.f, img = b.img || (b.img = b.cx.createImageData(S, S)), p = img.data, [cr, cg, cb] = b.rgb;
    for (let i = 0, j = 0; i < D.length; i++, j += 4) {
      const d = D[i], inside = sm((g - d) / e + .5);
      let al = 0;
      if (inside > 0) {
        const body = .3 + .7 * Math.max(0, 1 - d / Math.max(g, .02)) ** 1.3;       // 落ちたところが濃い
        const rim = Math.exp(-(((g - d - .05) / .07) ** 2)) * .28 * dry;          // 乾いた縁の淡い線
        al = inside * (body * .85 + rim) * Gr[i];
      }
      p[j] = cr; p[j + 1] = cg; p[j + 2] = cb; p[j + 3] = al * 255;
    }
    b.cx.putImageData(img, 0, 0);
  }
  function cover(img){ const sc = Math.max(canvas.width / img.width, canvas.height / img.height), w = img.width * sc, h = img.height * sc; ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h); }

  function draw(now){
    if (!texOk) return;                      // 質感が来るまでは CSS の代替（同じ見た目）に任せる
    if (!dirty && !blooms.length) return;
    dirty = false;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = col; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (glow) { const g = ctx.createRadialGradient(glow.x * canvas.width, glow.y * canvas.height, 0, glow.x * canvas.width, glow.y * canvas.height, glow.r * Math.max(canvas.width, canvas.height));
      g.addColorStop(0, glow.col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    // 墨：紙の色に正片叠底で重ねる（顔料は光を引くだけ）。大きくぼかした「にじみの暈」と本体の二回
    ctx.globalCompositeOperation = 'multiply';
    for (let k = blooms.length - 1; k >= 0; k--) {
      const b = blooms[k], t = (now - b.t0) / 1000;
      if (t > b.life) { blooms.splice(k, 1); continue; }
      if (!b.done) { paint(b, t); if (t > b.grow * 1.8) b.done = true; }
      const op = b.a * inkK * sm(t / .6) * (1 - sm((t - b.life * .3) / (b.life * .7)));
      if (op <= .003) continue;
      const R = b.r * q * (1 + .1 * t / b.life);
      ctx.save(); ctx.translate(b.x * q, b.y * q); ctx.rotate(b.rot);
      ctx.globalAlpha = op * .45; ctx.drawImage(b.c, -R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
      ctx.globalAlpha = op; ctx.drawImage(b.c, -R, -R, R * 2, R * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1; cover(tex);
    ctx.globalCompositeOperation = 'source-over';
  }
  return {
    bloom,
    draw,
    setColor(c, gl = null){ const k = c + (gl ? gl.col : ''); if (k !== this._k) { this._k = k; col = c; glow = gl; dirty = true; } },
    setInk(k){ if (Math.abs(k - inkK) > .002) { inkK = k; dirty = true; } },
    _k: '',
  };
}
