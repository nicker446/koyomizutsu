// 暦筒：共用的圆筒渲染器
// 原理同 Agrumea 的罐标：底图负责质感（盖子、纸带、光影），代码只把包装纸卷到圆柱上。
// 全站只有一块离屏画布，画好后复制到各处的 <canvas>，所以圆筒再多也只占一个渲染器。

const TAU = Math.PI * 2;
// 在 1024×1536 底图上量出来的像素
export const G = { W: 1024, H: 1536, cx: 510, r: 367, wrapTop: 314, wrapBot: 1414, bandTop: 757, bandBot: 908, lidBot: 314, REPEAT: 2 };

export function loadImage(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
}

export function createRenderer(src) {
  // 网页用的底图可以是缩小版；先放大回 1024×1536 的坐标系，下面的量测值都按这个尺寸
  let base = src;
  if (src.width !== G.W || src.height !== G.H) { base = document.createElement('canvas'); base.width = G.W; base.height = G.H; base.getContext('2d').drawImage(src, 0, 0, G.W, G.H); }
  const off = document.createElement('canvas'); off.width = G.W; off.height = G.H;
  const ctx = off.getContext('2d');

  // 明暗层：底图筒身提亮到平均为白，"正片叠底"后只留纸纹和光影
  const shade = document.createElement('canvas'); shade.width = G.W; shade.height = G.H;
  { const x = shade.getContext('2d'); x.drawImage(base, 0, 0);
    const d = x.getImageData(0, 0, G.W, G.H), p = d.data; let s = 0, n = 0;
    for (let y = 420; y < 720; y += 4) for (let xx = G.cx - 120; xx < G.cx + 120; xx += 4) { const i = (y * G.W + xx) * 4; s += (p[i] + p[i + 1] + p[i + 2]) / 3; n++; }
    const k = 250 / (s / n); for (let i = 0; i < p.length; i += 4) { p[i] = Math.min(255, p[i] * k); p[i + 1] = Math.min(255, p[i + 1] * k); p[i + 2] = Math.min(255, p[i + 2] * k); }
    x.putImageData(d, 0, 0); }

  // 体积层：左前方受光；背光处用藏青网点（孔版味）；左侧一条柔和高光
  const vol = document.createElement('canvas'); vol.width = G.W; vol.height = G.H;
  const hi = document.createElement('canvas'); hi.width = G.W; hi.height = G.H;
  { const v = vol.getContext('2d'), h = hi.getContext('2d'), L = -0.75, ink = '38,52,92';
    v.fillStyle = '#fff'; v.fillRect(0, 0, G.W, G.H);
    const thAt = x => Math.asin(Math.max(-1, Math.min(1, (x - G.cx) / G.r)));
    for (let px = G.cx - G.r; px < G.cx + G.r; px++) {
      const th = thAt(px + .5), lit = Math.max(0, Math.cos(th - L)), dark = 1 - (.55 + .45 * lit), k = 1 - dark * .55;
      v.fillStyle = `rgb(${255 * k | 0},${255 * k | 0},${255 * k | 0})`; v.fillRect(px, 0, 1, G.H);
      const g = Math.exp(-(((th + 0.62) / 0.28) ** 2)) * .22; if (g > .005) { h.fillStyle = `rgba(255,250,240,${g})`; h.fillRect(px, 0, 1, G.H); }
    }
    const step = 7;
    for (let y = step / 2; y < G.H; y += step) for (let x = G.cx - G.r + ((y / step) % 2 ? step / 2 : 0); x < G.cx + G.r; x += step) {
      const lit = Math.max(0, Math.cos(thAt(x) - L)), dark = Math.max(0, .62 - lit) / .62; if (dark <= 0) continue;
      v.fillStyle = `rgba(${ink},.42)`; v.beginPath(); v.arc(x, y, dark * step * .42, 0, TAU); v.fill();
    } }

  function compose(label, angle) {
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, G.W, G.H);
    const lw = label.width, lh = label.height, h = G.wrapBot - G.wrapTop;
    for (let px = G.cx - G.r; px < G.cx + G.r; px++) {
      const th = Math.asin(Math.max(-1, Math.min(1, (px + .5 - G.cx) / G.r)));
      let u = ((th + angle) / TAU * G.REPEAT) % 1; if (u < 0) u += 1;
      ctx.drawImage(label, Math.floor(u * lw), 0, 1, lh, px, G.wrapTop, 1, h);
    }
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(shade, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(base, 0, 0, G.W, G.lidBot, 0, 0, G.W, G.lidBot);
    ctx.drawImage(base, 0, G.bandTop, G.W, G.bandBot - G.bandTop, 0, G.bandTop, G.W, G.bandBot - G.bandTop);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(vol, 0, 0);
    ctx.globalCompositeOperation = 'screen'; ctx.drawImage(hi, 0, 0);
    ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  // 把一个目标画布登记进来；只在角度或包装纸变了时重画（脏标记）
  function attach(canvas, scale = 1) {
    canvas.width = Math.round(G.W * scale); canvas.height = Math.round(G.H * scale);
    const tctx = canvas.getContext('2d'); let last = { a: NaN, l: null };
    return {
      draw(label, angle) {
        if (label === last.l && Math.abs(angle - last.a) < 1e-4) return;
        compose(label, angle); tctx.clearRect(0, 0, canvas.width, canvas.height);
        tctx.drawImage(off, 0, 0, canvas.width, canvas.height); last = { a: angle, l: label };
      }
    };
  }
  return { attach };
}
