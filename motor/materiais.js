// Materiais e texturas procedurais (desenhadas em canvas por código, sem download, com cache por chave).
// Padrão inspirado no paint.js do kit externo (MIT); implementação própria. O ESTILO decide resolução, filtro e modo.
import * as THREE from 'three';
import { rng } from './util.js';
import { pbr } from './recursos.js';
import { parametrosAcabamento } from './acabamento.js';

const cache = new Map();
let EST = { modo: 'standard', texRes: 512, filtro: 'linear', saturacao: 1 };
export function configurarMateriais(estiloMateriais = {}) { EST = { ...EST, ...estiloMateriais }; }
export const estiloMateriais = () => EST;

function hexRgb(h) { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function dessat([r, g, b], s) { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [l + (r - l) * s, l + (g - l) * s, l + (b - l) * s].map((v) => Math.max(0, Math.min(255, v | 0))); }
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const varia = (c, d) => c.map((v) => Math.max(0, Math.min(255, v + d)));

function canvasTex(chave, desenhar, repetir = [1, 1]) {
  const k = `${chave}|${EST.texRes}|${EST.filtro}|${EST.saturacao}`;
  if (!cache.has(k)) {
    const N = EST.texRes, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'); desenhar(g, N);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (EST.filtro === 'nearest') { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; }
    cache.set(k, t);
  }
  const t = cache.get(k).clone(); t.repeat.set(...repetir); t.needsUpdate = true; return t;
}

// Relevo do próprio desenho (técnica do NormalMap-Online, acervo #115): brilho do canvas = altura → Sobel → mapa de normal.
// Escuro = fundo (rejunte, junta, veio), claro = alto. Desligado por padrão (relevo 0).
function normalDoCanvas(chave, desenhar, forca, repetir = [1, 1]) {
  const k = `normal|${chave}|${forca}|${EST.texRes}|${EST.filtro}|${EST.saturacao}`;
  if (!cache.has(k)) {
    const N = EST.texRes, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'); desenhar(g, N);
    const src = g.getImageData(0, 0, N, N).data, h = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) h[i] = (0.3 * src[i * 4] + 0.59 * src[i * 4 + 1] + 0.11 * src[i * 4 + 2]) / 255;
    // passa-alta: tira manchas e degradês grandes (sujeira, sombra de rodapé), senão viram "morro" e emenda falsa
    const cl = (v) => (v < 0 ? 0 : v >= N ? N - 1 : v); // borda presa: emenda de ladrilho não vira degrau
    const R = Math.max(2, N >> 5), tmp = new Float32Array(N * N), med = new Float32Array(N * N);
    for (let y = 0; y < N; y++) { let a = 0; for (let i = -R; i <= R; i++) a += h[y * N + cl(i)]; for (let x = 0; x < N; x++) { tmp[y * N + x] = a / (2 * R + 1); a += h[y * N + cl(x + R + 1)] - h[y * N + cl(x - R)]; } }
    for (let x = 0; x < N; x++) { let a = 0; for (let i = -R; i <= R; i++) a += tmp[cl(i) * N + x]; for (let y = 0; y < N; y++) { med[y * N + x] = a / (2 * R + 1); a += tmp[cl(y + R + 1) * N + x] - tmp[cl(y - R) * N + x]; } }
    for (let i = 0; i < N * N; i++) h[i] -= med[i];
    const H = (x, y) => h[cl(y) * N + cl(x)], out = g.createImageData(N, N), s = forca * N / 128;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      let nx = -dx * s / 8, ny = dy * s / 8, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; // canvas y desce, v sobe
      const o = (y * N + x) * 4; out.data[o] = (nx * 0.5 + 0.5) * 255; out.data[o + 1] = (ny * 0.5 + 0.5) * 255; out.data[o + 2] = (nz * 0.5 + 0.5) * 255; out.data[o + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (EST.filtro === 'nearest') { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; }
    cache.set(k, t);
  }
  const t = cache.get(k).clone(); t.repeat.set(...repetir); t.needsUpdate = true; return t;
}

// ---------- desenhos (todos com semente → sempre iguais) ----------
const DESENHOS = {
  madeira: (cor = '#4a3626', seed = 3) => (g, N) => {
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao), tabuas = 6, h = N / tabuas;
    for (let i = 0; i < tabuas; i++) {
      g.fillStyle = css(varia(base, (r() - 0.5) * 24)); g.fillRect(0, i * h, N, h);
      for (let k = 0; k < 40; k++) { g.strokeStyle = css(varia(base, -18 + r() * 10), 0.35); g.lineWidth = 1 + r() * 2; const y = i * h + r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(N * 0.3, y + (r() - 0.5) * 6, N * 0.6, y + (r() - 0.5) * 6, N, y + (r() - 0.5) * 4); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, i * h, N, Math.max(1, N / 256));
      const corte = r() * N; g.fillRect(corte, i * h, Math.max(1, N / 300), h);
    }
  },
  reboco: (cor = '#5b605c', seed = 5) => (g, N) => {
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao);
    g.fillStyle = css(base); g.fillRect(0, 0, N, N);
    for (let k = 0; k < 2500; k++) { g.fillStyle = css(varia(base, (r() - 0.5) * 30), 0.08); const s = 2 + r() * 14; g.fillRect(r() * N, r() * N, s, s); }
    for (let k = 0; k < 6; k++) { const x = r() * N, gr = g.createLinearGradient(x, N * 0.4, x, N); gr.addColorStop(0, 'rgba(30,24,18,0)'); gr.addColorStop(1, 'rgba(30,24,18,0.18)'); g.fillStyle = gr; g.fillRect(x, N * 0.4, 8 + r() * 40, N); }
    const bx = g.createLinearGradient(0, N * 0.75, 0, N); bx.addColorStop(0, 'rgba(0,0,0,0)'); bx.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = bx; g.fillRect(0, 0, N, N);
  },
  azulejo: (cor = '#dfe6e6', seed = 29) => (g, N) => {   // azulejo quadrado com rejunte (piscina, banheiro)
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao), n = 4, l = N / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = css(varia(base, (r() - 0.5) * 10)); g.fillRect(i * l, j * l, l, l); }
    g.fillStyle = css(varia(base, -55)); for (let i = 0; i <= n; i++) { g.fillRect(i * l - 1, 0, 2, N); g.fillRect(0, i * l - 1, N, 2); }
  },
  papel: (cor = '#4d5a52', seed = 7) => (g, N) => {
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao), b2 = varia(base, -14);
    for (let x = 0; x < N; x += N / 16) { g.fillStyle = css(((x / (N / 16)) % 2) ? base : b2); g.fillRect(x, 0, N / 16, N); }
    for (let k = 0; k < 90; k++) { g.fillStyle = css(varia(base, 30), 0.12); const x = r() * N, y = r() * N; g.beginPath(); g.ellipse(x, y, 3, 7, 0, 0, 7); g.fill(); }
    for (let k = 0; k < 1800; k++) { g.fillStyle = `rgba(20,16,12,${0.02 + r() * 0.05})`; g.fillRect(r() * N, r() * N, 3, 3); }
    for (let k = 0; k < 3; k++) { const x = r() * N, y = r() * N * 0.6, gr = g.createRadialGradient(x, y, 0, x, y, N * 0.2); gr.addColorStop(0, 'rgba(60,45,25,0.22)'); gr.addColorStop(1, 'rgba(60,45,25,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
  },
  porta: (cor = '#3e2f22', seed = 11) => (g, N) => {
    DESENHOS.madeira(cor, seed)(g, N);
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = N / 90;
    for (const [x, y, w, h] of [[0.14, 0.07, 0.72, 0.38], [0.14, 0.53, 0.72, 0.4]]) { g.strokeRect(x * N, y * N, w * N, h * N); g.strokeStyle = 'rgba(255,240,220,0.07)'; g.strokeRect(x * N + 3, y * N + 3, w * N, h * N); g.strokeStyle = 'rgba(0,0,0,0.45)'; }
  },
  tecido: (cor = '#3b4048', seed = 13) => (g, N) => {
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao); g.fillStyle = css(base); g.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y += 2) { g.fillStyle = css(varia(base, (r() - 0.5) * 10), 0.5); g.fillRect(0, y, N, 1); }
    for (let k = 0; k < 40; k++) { g.strokeStyle = css(varia(base, -25), 0.25); g.lineWidth = 2 + r() * 6; g.beginPath(); const x = r() * N; g.moveTo(x, 0); g.quadraticCurveTo(x + (r() - 0.5) * 60, N / 2, x + (r() - 0.5) * 30, N); g.stroke(); }
  },
  concreto: (cor = '#4d4f4c', seed = 19) => (g, N) => {
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao);
    g.fillStyle = css(base); g.fillRect(0, 0, N, N);
    for (let k = 0; k < 4000; k++) { g.fillStyle = css(varia(base, (r() - 0.5) * 26), 0.1); const s = 1 + r() * 6; g.fillRect(r() * N, r() * N, s, s); }
    for (let k = 0; k < 5; k++) { const x = r() * N, y = r() * N, gr = g.createRadialGradient(x, y, 0, x, y, N * (0.08 + r() * 0.15)); gr.addColorStop(0, 'rgba(20,18,14,0.35)'); gr.addColorStop(1, 'rgba(20,18,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); } // manchas de óleo
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = Math.max(1, N / 300);
    for (let k = 0; k < 3; k++) { g.beginPath(); let x = r() * N, y = r() * N; g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (r() - 0.5) * N * 0.1; y += (r() - 0.3) * N * 0.08; g.lineTo(x, y); } g.stroke(); } // rachaduras
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, N / 2 - 1, N, Math.max(1, N / 400)); g.fillRect(N / 2 - 1, 0, Math.max(1, N / 400), N); // juntas
  },
  couro: (cor = '#3a2a22', seed = 23) => (g, N) => {
    const r = rng(seed), base = dessat(hexRgb(cor), EST.saturacao); g.fillStyle = css(base); g.fillRect(0, 0, N, N);
    for (let k = 0; k < 2500; k++) { g.fillStyle = css(varia(base, (r() - 0.5) * 18), 0.15); g.fillRect(r() * N, r() * N, 2, 2); }
    for (let k = 0; k < 25; k++) { g.strokeStyle = 'rgba(210,190,160,0.08)'; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * N, y = r() * N; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 80, y + (r() - 0.5) * 30); g.stroke(); } // gasto
  },
  quadro: (cor = '#2a3330', seed = 17) => (g, N) => {
    const r = rng(seed); const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, '#2b3542'); gr.addColorStop(0.6, '#3d4038'); gr.addColorStop(1, '#1c1a16'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
    g.fillStyle = '#15140f'; g.beginPath(); g.moveTo(0, N * 0.7); for (let x = 0; x <= N; x += N / 20) g.lineTo(x, N * (0.62 + r() * 0.1)); g.lineTo(N, N); g.lineTo(0, N); g.fill();
    g.fillStyle = '#0e0d0b'; g.fillRect(N * 0.62, N * 0.45, N * 0.12, N * 0.22); g.fillStyle = 'rgba(210,170,90,0.6)'; g.fillRect(N * 0.665, N * 0.5, N * 0.03, N * 0.04);
    for (let k = 0; k < 3000; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * N, r() * N, 2, 2); }
  },
};

/** Material por nome: {tex:'madeira', cor, seed, rep:[u,v], rough, metal, emissivo, intensidadeEmissiva}. */
export function material(spec = {}) {
  const { tex, cor = '#777777', seed, rep = [1, 1], rough = 0.85, metal = 0, emissivo, intensidadeEmissiva = 1, transparente = false, opacidade = 1, lados } = spec;
  const p = { color: new THREE.Color(cor) };
  if (tex && tex.startsWith('pbr:')) {                     // textura fotográfica baixada (biblioteca, CC0)
    Object.assign(p, pbr(tex.slice(4), rep)); p.color = new THREE.Color(spec.tinta ?? '#ffffff');
    if (EST.filtro === 'nearest') for (const k of ['map', 'normalMap', 'roughnessMap']) if (p[k]) { p[k].magFilter = THREE.NearestFilter; p[k].minFilter = THREE.NearestMipmapNearestFilter; }
    if (EST.modo === 'lambert') { delete p.normalMap; delete p.roughnessMap; }
  } else if (tex && DESENHOS[tex]) {
    p.map = canvasTex(`${tex}|${cor}|${seed}`, DESENHOS[tex](cor, seed), rep); p.color = new THREE.Color('#ffffff');
    const relevo = spec.relevo ?? EST.relevo ?? 0;                    // força do relevo; 0 = liso (como antes)
    if (relevo > 0 && tex !== 'quadro') p.normalMap = normalDoCanvas(`${tex}|${cor}|${seed}`, DESENHOS[tex](cor, seed), relevo, rep);
  }
  if (!tex) { const c = dessat(hexRgb(cor), EST.saturacao); p.color = new THREE.Color(`rgb(${c[0]},${c[1]},${c[2]})`); }
  if (emissivo) { p.emissive = new THREE.Color(emissivo); p.emissiveIntensity = intensidadeEmissiva; }
  if (transparente) { p.transparent = true; p.opacity = opacidade; p.depthWrite = false; }
  if (lados === 'dois') p.side = THREE.DoubleSide;
  let m;
  if (spec.acabamento) m = new THREE.MeshStandardMaterial({
    ...p, metalness: metal, ...parametrosAcabamento(spec.acabamento),
  });
  else if (EST.modo === 'lambert') m = new THREE.MeshLambertMaterial(p);
  else m = new THREE.MeshStandardMaterial({ ...p, roughness: rough, metalness: metal });
  if (EST.snap) aplicarSnap(m, EST.snap);
  return m;
}

/** Vértices "presos" à grade da tela (tremor típico de jogos antigos). Injeção no shader padrão do three. */
export function aplicarSnap(m, [sx, sy]) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(${sx.toFixed(1)}, ${sy.toFixed(1)}) * 0.5) / (vec2(${sx.toFixed(1)}, ${sy.toFixed(1)}) * 0.5) * gl_Position.w;`);
  };
  m.customProgramCacheKey = () => `snap${sx}x${sy}`;
}

export const desenhos = DESENHOS;
export { canvasTex };

// Ferro padrão do estúdio (05/12, Arthur escolheu o "C" do teste #87): liso, com a cor e o brilho médios do
// ferro fundido do glsl-studies metals/05. O ferro antigo (#151412–#222) sumia no escuro.
export function ferroLiso(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ metalness: 0.48, roughness: 0.76, ...extra });
  m.color.setRGB(0.09, 0.092, 0.096, THREE.LinearSRGBColorSpace);
  return m;
}
