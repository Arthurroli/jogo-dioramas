// Utilitários determinísticos do motor (tempo em SEGUNDOS, não quadros).
// Easing smootherstep e spline Catmull-Rom derivados de motion.js do ricksclips-style-kit (MIT, © 2026 @caesarscales).
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t);
export const rad = (g) => g * Math.PI / 180;

export const EASE = {
  linear: (t) => clamp(t),
  suave: (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); },
  saida: (t) => 1 - Math.pow(1 - clamp(t), 3),
  entrada: (t) => Math.pow(clamp(t), 3),
  inout: (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  degrau: (t) => (t >= 1 ? 1 : 0),
  volta: (t, s = 1.4) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; },
  // Curvas de movimento (princípios de animação, docs/principios-animacao-3d.md). Velocidade contínua, sem saltos.
  // freia: arranca rápido e freia longo (f'(0)=f'(1)=0, pico de velocidade em 1/3).
  freia: (t) => { t = clamp(t); return 1 - Math.pow(1 - t, 3) * (1 + 3 * t); },
  // preparacao: tranco curto para o lado contrário (-5% nos primeiros 14%) e depois avança freando.
  preparacao: (t) => { t = clamp(t); const a = 0.14, d = -0.05; return t < a ? d * EASE.suave(t / a) : d + (1 - d) * EASE.freia((t - a) / (1 - a)); },
  // assentar: passa ~4% do ponto e volta ao repouso (follow through).
  assentar: (t) => { t = clamp(t); const a = 0.7, o = 1.04; return t < a ? o * EASE.freia(t / a) : o - (o - 1) * EASE.suave((t - a) / (1 - a)); },
};
/** Nomes aceitos no campo "curva" (ação, chave da câmera ou mapa "curvas" da cena). */
export const CURVAS = ['linear', 'suave', 'preparacao', 'assentar'];
/** Aplica uma curva às chaves de movimento (todas menos a primeira, cortes e degraus). Sem curva = nada muda. */
export function aplicarCurva(chaves, curva) {
  if (!curva) return chaves;
  if (!CURVAS.includes(curva)) throw new Error(`curva desconhecida: ${curva} (use ${CURVAS.join(' | ')})`);
  return chaves.map((c, i) => (i === 0 || c.corte || c.ease === 'degrau' ? c : { ...c, ease: curva }));
}

/** Gerador pseudoaleatório com semente (mulberry32). */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Ruído suave 1D em [-1,1] (value noise), determinístico. */
export function ruido(x, seed = 0) {
  const h = (n) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}
/** Ruído fractal (2 oitavas) — tremor de mão, chama, vento. */
export const ruidoF = (x, seed = 0) => 0.7 * ruido(x, seed) + 0.3 * ruido(x * 2.7, seed + 9);

/** Catmull-Rom por pontos 3D; u em [0,1]. */
export function spline(pts, u) {
  const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return p1.map((_, k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
}

/** Trilha de chaves [{t, v, ease}] já com tempos numéricos. Valor numérico ou vetor. */
export function trilha(chaves, t) {
  if (!chaves.length) return undefined;
  if (t <= chaves[0].t) return chaves[0].v;
  const ult = chaves[chaves.length - 1];
  if (t >= ult.t) return ult.v;
  let i = 0; while (i < chaves.length - 2 && t > chaves[i + 1].t) i++;
  const a = chaves[i], b = chaves[i + 1];
  if (b.corte) return a.v;
  const e = EASE[b.ease || 'suave'] || EASE.suave;
  return mix(a.v, b.v, e((t - a.t) / Math.max(1e-6, b.t - a.t)));
}

/** Normaliza texto para casar palavras da narração (sem acento, minúsculas, só letras/números). */
export const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Mescla profunda simples: objetos se fundem, listas da cena se CONCATENAM à base. */
export function mesclar(base, cena) {
  if (Array.isArray(base) && Array.isArray(cena)) return [...base, ...cena];
  if (base && cena && typeof base === 'object' && typeof cena === 'object' && !Array.isArray(base)) {
    const r = { ...base };
    for (const k of Object.keys(cena)) r[k] = k in base ? mesclar(base[k], cena[k]) : cena[k];
    return r;
  }
  return cena === undefined ? base : cena;
}
