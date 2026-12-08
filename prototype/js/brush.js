// 筆文字：書体（Yuji Syuku）の字形に、墨の質感を GPU で一字ずつ与える。
//  ・縁はなめらかで、ほんの少しだけ揺れる（破れた布のようなぎざぎざにはしない）
//  ・墨だまり：画の縁は濃く、中はわずかに透けて紙が見える
//  ・かすれ（飛白）：筆の進む向き（画の縁に沿う向き）に細い掠れが走る。乾いた所にだけ出る
//  ・紙の繊維が墨の中にも少し見え、画の外側にはごく淡いにじみ
// 結果は canvas のまま页面に置く（PNG に書き出さない → 速い）。WebGL が使えない端末では書体そのまま。

import { viewDPR } from './seasons.js';
export const BRUSH = '"Yuji Syuku", "Hiragino Mincho ProN", serif';

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
uniform sampler2D g; uniform vec2 res; uniform vec3 ink; uniform float seed;
varying vec2 uv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float t = 0., a = .5; for (int i = 0; i < 4; i++) { t += a * n(p); p *= 2.03; a *= .5; } return t / .9375; }
float A(vec2 q){ return texture2D(g, q).a; }
void main(){
  float a0 = A(uv);
  float b1 = 0., b2 = 0., b3 = 0.; vec2 gr = vec2(0.);
  for (int i = 0; i < 16; i++) {
    float an = float(i) * .3927; vec2 d = vec2(cos(an), sin(an));
    b1 += A(uv + d * .0035); float s = A(uv + d * .022); b2 += s; gr += d * s; b3 += A(uv + d * .045);
  }
  b1 /= 16.; b2 /= 16.; b3 /= 16.;
  vec2 nr = length(gr) > .001 ? normalize(gr) : vec2(0., 1.);
  vec2 tg = vec2(-nr.y, nr.x);
  vec2 p = uv;
  float edge = smoothstep(.36, .64, mix(a0, b1, .6) + (fbm(p * 46. + seed) - .5) * .16);
  float inner = smoothstep(.5, .98, b2);
  float dens = mix(1., .9, inner) + .08 * (1. - inner);
  dens *= .94 + .06 * fbm(p * 7. + seed * 2.);
  float st = fbm(vec2(dot(p, nr) * 190., dot(p, tg) * 4.5) + seed) * .75 + n(vec2(dot(p, nr) * 520., dot(p, tg) * 12.)) * .25;
  float dry = smoothstep(.55, .8, fbm(p * 2.2 + vec2(seed * .7, seed * 1.3)));
  float k = dry * smoothstep(.55, .75, st) * pow(1. - inner, 1.2);
  float al = edge * (1. - k * .9) * dens;
  al *= .95 + .05 * n(p * 650.);
  float halo = smoothstep(.02, .6, b3) * (1. - edge) * .12;
  al = clamp(max(al, halo), 0., 1.);
  gl_FragColor = vec4(ink * al, al);
}`;

let GL = null;
function gl(){
  if (GL !== null) return GL;
  try {
    const c = document.createElement('canvas'), x = c.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!x) return GL = false;
    const sh = (t, s) => { const o = x.createShader(t); x.shaderSource(o, s); x.compileShader(o); if (!x.getShaderParameter(o, x.COMPILE_STATUS)) throw x.getShaderInfoLog(o); return o; };
    const pr = x.createProgram(); x.attachShader(pr, sh(x.VERTEX_SHADER, VS)); x.attachShader(pr, sh(x.FRAGMENT_SHADER, FS)); x.linkProgram(pr); x.useProgram(pr);
    const b = x.createBuffer(); x.bindBuffer(x.ARRAY_BUFFER, b); x.bufferData(x.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), x.STATIC_DRAW);
    const loc = x.getAttribLocation(pr, 'p'); x.enableVertexAttribArray(loc); x.vertexAttribPointer(loc, 2, x.FLOAT, false, 0, 0);
    const tex = x.createTexture(); x.bindTexture(x.TEXTURE_2D, tex);
    for (const [k, v] of [[x.TEXTURE_MIN_FILTER, x.LINEAR], [x.TEXTURE_MAG_FILTER, x.LINEAR], [x.TEXTURE_WRAP_S, x.CLAMP_TO_EDGE], [x.TEXTURE_WRAP_T, x.CLAMP_TO_EDGE]]) x.texParameteri(x.TEXTURE_2D, k, v);
    x.pixelStorei(x.UNPACK_FLIP_Y_WEBGL, true);
    return GL = { c, x, u: n => x.getUniformLocation(pr, n) };
  } catch (e) { console.warn('brush: WebGL なし', e); return GL = false; }
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const cache = new Map();
// 一字を描いた canvas（キャッシュ）。px は字の大きさ（CSS px）
export function brushChar(ch, px, color){
  const dpr = Math.min(viewDPR(), 1100 / (px * 1.24)), key = `${ch}|${Math.round(px)}|${color}|${dpr.toFixed(2)}`;
  if (cache.has(key)) return cache.get(key);
  const pad = px * .12, size = Math.ceil((px + pad * 2) * dpr);
  const src = document.createElement('canvas'); src.width = src.height = size;
  const x = src.getContext('2d'); x.scale(dpr, dpr); x.font = `${px}px ${BRUSH}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const out = document.createElement('canvas'); out.width = out.height = size;
  const G = gl();
  if (G) {
    x.fillStyle = '#fff'; x.fillText(ch, pad + px / 2, pad + px / 2 + px * .04);
    const { c, x: g } = G; c.width = c.height = size; g.viewport(0, 0, size, size);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
    g.uniform2f(G.u('res'), size, size); g.uniform3fv(G.u('ink'), rgb(color)); g.uniform1f(G.u('seed'), (ch.codePointAt(0) % 97) * .37);
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    out.getContext('2d').drawImage(c, 0, 0);
  } else {
    x.fillStyle = color; x.fillText(ch, pad + px / 2, pad + px / 2 + px * .04);
    out.getContext('2d').drawImage(src, 0, 0);
  }
  cache.set(key, out); return out;
}

// 一行を一字ずつの canvas に（各字に遮罩。.m の出現と同じ）
// Google Fonts は字ごとに分けて配るので、描く前にその字の分を読みこんでおく
export function brushLine(el, text, color, { delay = 70 } = {}){
  const px = parseFloat(getComputedStyle(el).fontSize), chars = [...text];
  el.setAttribute('aria-label', text);
  el.innerHTML = chars.map((ch, i) => `<span class="m" aria-hidden="true"><span style="transition-delay:${i * delay}ms"><canvas class="g"></canvas></span></span>`).join('');
  const cvs = [...el.querySelectorAll('canvas.g')];
  const paint = () => cvs.forEach((cv, i) => { const s = brushChar(chars[i], px, color); cv.width = s.width; cv.height = s.height; cv.getContext('2d').drawImage(s, 0, 0); });
  return Promise.race([document.fonts.load(`${px}px "Yuji Syuku"`, text), new Promise(r => setTimeout(r, 2500))]).then(paint, paint);
}

export const fontReady = () => Promise.race([document.fonts.load(`40px "Yuji Syuku"`, '暦筒立夏'), new Promise(r => setTimeout(r, 2500))]);
