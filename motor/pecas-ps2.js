// Teste "cutscene de PS2" (Claude, 28/11/2026): cenário de cidadezinha colonial brasileira, tudo desenhado por código
// (texturas em canvas, geometria própria). Nada de jogo existente. Registradas em OBJETOS no fim de objetos.js (só acréscimo).
// Peças: igreja_colonial · adro_ps2 · cruzeiro · poste_fiacao · cemiterio · palmeira_imperial · arvore_ps2 · corvos · ceu_ps2 · banco_ps2
import * as THREE from 'three';
import { rng, rad, clamp, ruido } from './util.js';

// ------------------------------------------------------------------ utilitários
const cache = new Map();
function tex(chave, w, h, desenhar, rep = [1, 1]) {
  let base = cache.get(chave);
  if (!base) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenhar(cv.getContext('2d'), w, h);
    base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.wrapS = base.wrapT = THREE.RepeatWrapping; base.anisotropy = 4;
    cache.set(chave, base);
  }
  const t = base.clone(); t.repeat.set(...rep); t.needsUpdate = true; return t;
}
const mat = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
function m(geo, material, x = 0, y = 0, z = 0, pai = null, sombra = true) {
  const k = new THREE.Mesh(geo, material); k.position.set(x, y, z); k.castShadow = sombra; k.receiveShadow = true; if (pai) pai.add(k); return k;
}
const caixa = (w, h, d, material, x, y, z, pai, sombra) => m(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z, pai, sombra);
function manchas(g, w, h, r, n, cor, a0, a1, rmin, rmax) {
  for (let i = 0; i < n; i++) { g.globalAlpha = a0 + r() * (a1 - a0); g.fillStyle = cor; g.beginPath(); g.ellipse(r() * w, r() * h, rmin + r() * (rmax - rmin), rmin + r() * (rmax - rmin), r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}

// ------------------------------------------------------------------ texturas (canvas)
const T = {
  // cal envelhecida: escorridos sob a cornija, umidade verde-cinza no pé, rachaduras
  cal: (g, w, h) => {
    const r = rng(11); g.fillStyle = '#e2dccb'; g.fillRect(0, 0, w, h);
    manchas(g, w, h, r, 260, '#c9c1ad', 0.08, 0.25, 6, 30);
    manchas(g, w, h, r, 120, '#f2eee4', 0.1, 0.3, 4, 18);
    for (let i = 0; i < 70; i++) { const x = r() * w, L = h * (0.08 + r() * 0.35); const gr = g.createLinearGradient(0, 0, 0, L);
      gr.addColorStop(0, 'rgba(70,62,50,0.32)'); gr.addColorStop(1, 'rgba(70,62,50,0)'); g.fillStyle = gr; g.fillRect(x, 0, 1.5 + r() * 5, L); }
    const um = g.createLinearGradient(0, h, 0, h * 0.72); um.addColorStop(0, 'rgba(66,70,54,0.5)'); um.addColorStop(1, 'rgba(58,66,48,0)');
    g.fillStyle = um; g.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 40; i++) { g.globalAlpha = 0.12 + r() * 0.18; g.fillStyle = '#4d553c'; g.fillRect(r() * w, h * (0.8 + r() * 0.2), 2 + r() * 4, -(h * (0.03 + r() * 0.12))); }
    g.globalAlpha = 0.55; g.strokeStyle = '#7d7462'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 14; y += 4 + r() * 10; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
  },
  // cantaria pintada de ocre, gasta
  ocre: (g, w, h) => { const r = rng(12); g.fillStyle = '#a68250'; g.fillRect(0, 0, w, h); manchas(g, w, h, r, 900, '#7e6240', 0.1, 0.3, 1, 5); manchas(g, w, h, r, 400, '#c8a470', 0.08, 0.22, 1, 4); manchas(g, w, h, r, 60, '#5e5a44', 0.1, 0.25, 4, 12); },
  // pedra cinza em blocos (embasamento, degraus)
  pedra: (g, w, h) => { const r = rng(13); g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h); manchas(g, w, h, r, 300, '#6f6a62', 0.15, 0.45, 2, 9); manchas(g, w, h, r, 120, '#aaa59a', 0.1, 0.3, 2, 7);
    g.strokeStyle = 'rgba(40,38,34,0.75)'; g.lineWidth = 2; const fila = h / 3; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(0, j * fila); g.lineTo(w, j * fila); g.stroke();
      for (let x = (j % 2) * w / 6; x < w; x += w / 3) { g.beginPath(); g.moveTo(x, j * fila); g.lineTo(x, (j + 1) * fila); g.stroke(); } } },
  // telha colonial (capa e canal), com limo
  telha: (g, w, h) => { const r = rng(14); g.fillStyle = '#5a2e1e'; g.fillRect(0, 0, w, h); const nx = 8, ny = 8, cw = w / nx, ch = h / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * cw, y = j * ch, k = r();
      const gr = g.createLinearGradient(x, 0, x + cw, 0); const base = k < 0.15 ? [120, 70, 50] : k < 0.25 ? [90, 92, 70] : [150 + r() * 30, 74 + r() * 20, 46];
      gr.addColorStop(0, `rgb(${base.map((v) => v * 0.55).join(',')})`); gr.addColorStop(0.5, `rgb(${base.join(',')})`); gr.addColorStop(1, `rgb(${base.map((v) => v * 0.6).join(',')})`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(x + cw / 2, y + ch * 0.55, cw * 0.46, ch * 0.62, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(30,14,8,0.6)'; g.fillRect(x, y + ch - 3, cw, 3); }
    manchas(g, w, h, r, 40, '#56603e', 0.2, 0.5, 4, 16); },
  // porta de madeira almofadada com cravos de ferro
  porta: (g, w, h) => { const r = rng(15); g.fillStyle = '#4a2c1a'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(${30 + r() * 30},${16 + r() * 14},8,${0.25 + r() * 0.3})`; g.fillRect(x, 0, 1 + r() * 2, h); }
    g.strokeStyle = '#2a170c'; g.lineWidth = 6; for (const [y0, y1] of [[0.06, 0.4], [0.48, 0.94]]) { g.strokeRect(w * 0.14, h * y0, w * 0.72, h * (y1 - y0)); g.fillStyle = 'rgba(255,220,170,0.06)'; g.fillRect(w * 0.18, h * y0 + 6, w * 0.64, h * (y1 - y0) - 12); }
    g.fillStyle = '#1b1510'; for (const y of [0.03, 0.44, 0.97]) for (let x = 0.1; x < 0.95; x += 0.13) { g.beginPath(); g.arc(w * x, h * y, 4, 0, 7); g.fill(); }
    g.fillStyle = '#3a2f22'; g.fillRect(w * 0.9, h * 0.5, 8, 30); },
  // veneziana azul descascando
  veneziana: (g, w, h) => { const r = rng(16); g.fillStyle = '#2f5470'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) { g.fillStyle = 'rgba(10,20,30,0.55)'; g.fillRect(0, y + 7, w, 3); g.fillStyle = 'rgba(170,200,220,0.18)'; g.fillRect(0, y, w, 2); }
    manchas(g, w, h, r, 30, '#7a6a52', 0.4, 0.8, 2, 9); g.strokeStyle = '#1e3446'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); },
  // interior da nave visto pela porta: escuro, altar dourado e velas
  interior: (g, w, h) => { const r = rng(17); g.fillStyle = '#0c0806'; g.fillRect(0, 0, w, h);
    const gl = g.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, w * 0.55); gl.addColorStop(0, 'rgba(255,170,80,0.55)'); gl.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6b4a1c'; g.fillRect(w * 0.3, h * 0.3, w * 0.4, h * 0.5); g.fillStyle = '#a07a30';
    for (let i = 0; i < 5; i++) g.fillRect(w * (0.32 + i * 0.08), h * 0.32, w * 0.03, h * 0.46);
    g.fillStyle = '#2a1a0c'; g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.09, Math.PI, 0); g.fill(); g.fillRect(w * 0.41, h * 0.42, w * 0.18, h * 0.2);
    g.fillStyle = '#3a2412'; for (let j = 0; j < 4; j++) g.fillRect(w * 0.05, h * (0.82 + j * 0.045), w * 0.9, h * 0.02);
    for (let i = 0; i < 22; i++) { const x = w * (0.3 + r() * 0.4), y = h * (0.74 + r() * 0.06); g.fillStyle = '#e8dcc0'; g.fillRect(x, y, 2, 6); g.fillStyle = 'rgba(255,200,110,0.9)'; g.beginPath(); g.arc(x + 1, y - 2, 2.2, 0, 7); g.fill(); } },
  // chão de terra vermelha
  terra: (g, w, h) => { const r = rng(18); g.fillStyle = '#7e5a40'; g.fillRect(0, 0, w, h); manchas(g, w, h, r, 500, '#6a4a34', 0.15, 0.4, 3, 22); manchas(g, w, h, r, 260, '#9a7354', 0.12, 0.35, 2, 14);
    manchas(g, w, h, r, 120, '#5c6a3c', 0.15, 0.45, 4, 20); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${150 + r() * 60},${140 + r() * 50},${120 + r() * 40},0.7)`; g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2); } },
  // tufo de capim (alfa)
  capim: (g, w, h) => { const r = rng(19); g.clearRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = w * (0.15 + r() * 0.7), cv = (r() - 0.5) * w * 0.5;
    g.strokeStyle = `rgb(${60 + r() * 50},${80 + r() * 40},${36 + r() * 20})`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + cv * 0.3, h * 0.5, x + cv, h * (0.05 + r() * 0.4)); g.stroke(); } },
  // folha de palmeira (alfa)
  fronde: (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#4a5a2c'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    for (let y = 6; y < h - 4; y += 7) { const L = w * 0.48 * Math.sin(Math.PI * (y / h)) + 6; g.strokeStyle = y % 14 ? '#3f5a26' : '#557030'; g.lineWidth = 3;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * L, y + 14); g.stroke(); } } },
  // céu nublado com nuvens baixas
  ceu: (g, w, h) => { const r = rng(20); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6f7a84'); gr.addColorStop(0.55, '#a9b0b3'); gr.addColorStop(1, '#c4c6c0'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const x = r() * w, y = h * (0.1 + r() * 0.45), rx = 30 + r() * 120, ry = 8 + r() * 26;
      g.globalAlpha = 0.08 + r() * 0.18; g.fillStyle = r() < 0.5 ? '#e4e4de' : '#59626c'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x - w, y, rx, ry, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1; },
  lapide: (g, w, h) => { const r = rng(21); g.fillStyle = '#9c978c'; g.fillRect(0, 0, w, h); manchas(g, w, h, r, 120, '#5f6650', 0.2, 0.5, 2, 10); manchas(g, w, h, r, 80, '#6e695f', 0.2, 0.5, 2, 8);
    g.fillStyle = 'rgba(40,38,32,0.6)'; for (let j = 0; j < 4; j++) g.fillRect(w * 0.25, h * (0.3 + j * 0.1), w * (0.3 + r() * 0.2), 3); },
  halo: (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(0.25, 'rgba(255,190,110,0.45)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); },
};
const TX = (nome, rep, w = 256, h = 256) => tex(nome, w, h, T[nome], rep);

// halo aditivo (no lugar do bloom do PS2)
function halo(pai, x, y, z, tam = 0.8, cor = '#ffd9a0', forca = 0.7) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX('halo', [1, 1], 128, 128), color: cor, transparent: true, opacity: forca, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sp.position.set(x, y, z); sp.scale.set(tam, tam, 1); pai.add(sp); return sp;
}

// arco: retângulo com volta perfeita (base em y=0, centro em x=0)
function arco(w, h, caminho = new THREE.Shape()) {
  const hs = h - w / 2; caminho.moveTo(-w / 2, 0); caminho.lineTo(-w / 2, hs); caminho.absarc(0, hs, w / 2, Math.PI, 0, true); caminho.lineTo(w / 2, 0); caminho.lineTo(-w / 2, 0); return caminho;
}
function moldura(w, h, f, prof, material) {        // moldura de cantaria em arco, saliente
  const s = arco(w + 2 * f, h + f); s.holes.push(arco(w, h, new THREE.Path()));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: false, curveSegments: 10 }), material);
}
function vao(w, h, prof, material) { return new THREE.Mesh(new THREE.ExtrudeGeometry(arco(w, h), { depth: prof, bevelEnabled: false, curveSegments: 10 }), material); }
// ExtrudeGeometry usa coordenadas como UV: escala de textura por metro
const porMetro = (t, mx, my = mx) => { t.repeat.set(1 / mx, 1 / my); return t; };

function sino(cor = '#6e5428') {
  const pts = [[0, 0.62], [0.09, 0.6], [0.16, 0.52], [0.19, 0.36], [0.23, 0.16], [0.31, 0.03], [0.33, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const s = new THREE.Mesh(new THREE.LatheGeometry(pts, 10), mat({ color: cor, roughness: 0.4, metalness: 0.75, side: THREE.DoubleSide })); s.castShadow = true; return s;
}

// ================================================================== peças
export const PECAS_PS2 = {
  /** Igreja colonial (frente = +z, fachada em z=0). s.largura (nave, 10), s.altura (9.5), s.prof (18), s.lampioes, s.porta (0..1 abre p/ fora).
   *  alvos: porta, sino_e, sino_d, torre_e, torre_d, oculo, lampiao_e. props: porta, sinos (amplitude do balanço 0..1). */
  igreja_colonial(ctx, s) {
    const g = new THREE.Group(), L = s.largura ?? 10, A = s.altura ?? 9.5, P = s.prof ?? 18, alvos = {};
    const cal = (rx, ry = 1) => mat({ map: TX('cal', [rx, ry]) });
    const OCRE = mat({ map: TX('ocre', [1, 1]) }), PEDRA = mat({ map: TX('pedra', [2, 1]) }), ESC = mat({ color: '#0d0b0a', roughness: 1 });
    const FERRO = mat({ color: '#1a1816', roughness: 0.5, metalness: 0.6 });
    const PROF_PORTAL = 2.6, pw = 2.5, ph = 4.7;
    // fachada com vão da porta (espessa: o vão vira o átrio)
    const fs = new THREE.Shape(); fs.moveTo(-L / 2, 0); fs.lineTo(L / 2, 0); fs.lineTo(L / 2, A); fs.lineTo(-L / 2, A); fs.lineTo(-L / 2, 0);
    fs.holes.push(arco(pw, ph, new THREE.Path()));
    const tf = porMetro(TX('cal', [1, 1]), L / 2, A); tf.offset.set(0.5, 0);
    m(new THREE.ExtrudeGeometry(fs, { depth: PROF_PORTAL, bevelEnabled: false, curveSegments: 12 }), mat({ map: tf }), 0, 0, -PROF_PORTAL, g);
    // nave atrás + interior pintado no fundo do átrio
    caixa(L, A, P - PROF_PORTAL, cal(P / 6), 0, 0, -PROF_PORTAL - (P - PROF_PORTAL) / 2, g);
    m(new THREE.PlaneGeometry(pw, ph), mat({ map: TX('interior', [1, 1], 256, 384), emissive: '#ffffff', emissiveMap: TX('interior', [1, 1], 256, 384), emissiveIntensity: 0.55 }), 0, ph / 2, -PROF_PORTAL + 0.01, g, false);
    const luzInt = new THREE.PointLight('#ffae5a', 0, 9, 2); luzInt.position.set(0, 2.2, -PROF_PORTAL + 0.6); g.add(luzInt);
    // embasamento de pedra
    caixa(L + 0.3, 0.75, 0.25, PEDRA, -0, 0, 0.08, g);
    // pilastras, capitéis, cornija em 3 camadas
    for (const x of [-L / 2 + 0.3, -2.3, 2.3, L / 2 - 0.3]) { caixa(0.55, A - 0.4, 0.22, OCRE, x, 0.4, 0.1, g); caixa(0.75, 0.3, 0.32, OCRE, x, A - 0.55, 0.12, g); }
    caixa(L + 0.5, 0.22, 0.5, OCRE, 0, A - 0.2, 0.1, g); caixa(L + 0.8, 0.2, 0.7, OCRE, 0, A + 0.02, 0.12, g); caixa(L + 0.4, 0.16, 0.45, OCRE, 0, A + 0.22, 0.06, g);
    // frontão barroco recortado com volutas + borda ocre + óculo
    const fr = (k) => { const sh = new THREE.Shape(); sh.moveTo(-4.6 * k, 0); sh.bezierCurveTo(-4.6 * k, 1.3 * k, -3.0 * k, 1.0 * k, -2.6 * k, 2.0 * k);
      sh.bezierCurveTo(-2.3 * k, 2.8 * k, -1.6 * k, 2.7 * k, -1.2 * k, 3.3 * k); sh.quadraticCurveTo(0, 4.7 * k, 1.2 * k, 3.3 * k);
      sh.bezierCurveTo(1.6 * k, 2.7 * k, 2.3 * k, 2.8 * k, 2.6 * k, 2.0 * k); sh.bezierCurveTo(3.0 * k, 1.0 * k, 4.6 * k, 1.3 * k, 4.6 * k, 0); sh.lineTo(-4.6 * k, 0); return sh; };
    const tfr = porMetro(TX('cal', [1, 1]), 4.6, 3); tfr.offset.set(0.5, 0);
    m(new THREE.ExtrudeGeometry(fr(1), { depth: 0.5, bevelEnabled: false, curveSegments: 14 }), mat({ map: tfr }), 0, A + 0.38, -0.4, g);
    m(new THREE.ExtrudeGeometry(fr(1.05), { depth: 0.36, bevelEnabled: false, curveSegments: 14 }), OCRE, 0, A + 0.3, -0.3, g);
    const oc = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 16), OCRE); oc.position.set(0, A + 2.0, 0.13); g.add(oc);
    m(new THREE.CircleGeometry(0.42, 16), ESC, 0, A + 2.0, 0.11, g, false); alvos.oculo = oc;
    for (const a of [0, 1, 2, 3]) { const b = m(new THREE.BoxGeometry(0.06, 0.84, 0.04), FERRO, 0, A + 2.0, 0.14, g, false); b.rotation.z = a * Math.PI / 4; }
    // cruz no topo do frontão, pinhas nas pontas
    caixa(0.14, 1.3, 0.14, FERRO, 0, A + 4.95, -0.15, g); caixa(0.7, 0.13, 0.14, FERRO, 0, A + 5.75, -0.15, g);
    for (const x of [-4.5, 4.5]) { caixa(0.5, 0.35, 0.5, OCRE, x, A + 0.38, -0.15, g); m(new THREE.SphereGeometry(0.22, 8, 6), OCRE, x, A + 0.95, -0.15, g); }
    // portal: moldura, portas (abrem para fora, pivô nas laterais), aldrava
    const mp = moldura(pw, ph, 0.38, 0.32, OCRE); mp.position.set(0, 0, 0); g.add(mp);
    caixa(0.9, 0.5, 0.3, OCRE, 0, ph + 0.35, 0.05, g);                                        // fecho do arco
    const nicho = vao(0.7, 1.2, 0.06, ESC); nicho.position.set(0, ph + 1.0, 0.02); g.add(nicho);  // nicho do padroeiro
    const mn = moldura(0.7, 1.2, 0.14, 0.12, OCRE); mn.position.set(0, ph + 1.0, 0.02); g.add(mn);
    m(new THREE.CapsuleGeometry(0.12, 0.42, 3, 6), mat({ color: '#d8d0bf', roughness: 0.6 }), 0, ph + 1.42, 0.05, g);
    const portas = [];
    for (const lado of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(lado * pw / 2, 0, -0.05); g.add(piv);
      const t = TX('porta', [1, 1], 128, 256); if (lado > 0) { t.repeat.x = -1; t.offset.x = 1; }
      const f = new THREE.Shape(); const hs = ph - pw / 2;   // folha = metade do arco
      f.moveTo(0, 0); f.lineTo(0, hs); f.absarc(-lado * pw / 2, hs, pw / 2, lado > 0 ? 0 : Math.PI, Math.PI / 2, lado < 0); f.lineTo(-lado * pw / 2, 0); f.lineTo(0, 0);
      const folha = m(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }), mat({ map: porMetro(t, -lado * pw / 2, ph) }), 0, 0, -0.1, piv);
      portas.push([piv, lado]);
    }
    alvos.porta = portas[0][0];
    // janelas do coro (arco, veneziana, peitoril, grade)
    for (const x of [-3.5, 3.5]) {
      const v = vao(1.15, 2.2, 0.04, ESC); v.position.set(x, 5.2, 0.02); g.add(v);
      const mj = moldura(1.15, 2.2, 0.22, 0.2, OCRE); mj.position.set(x, 5.2, 0); g.add(mj);
      caixa(1.6, 0.14, 0.35, OCRE, x, 5.06, 0.1, g);
      for (const k of [-1, 1]) { const ve = caixa(0.56, 1.6, 0.05, mat({ map: TX('veneziana', [1, 1], 64, 128) }), x + k * 0.29, 5.25, 0.08, g); }
    }
    // janelas laterais da nave
    for (const lado of [-1, 1]) for (let i = 0; i < 4; i++) {
      const z = -4.5 - i * 3.6, v = vao(1.0, 2.0, 0.04, ESC); v.position.set(lado * (L / 2 + 0.01), 4.6, z); v.rotation.y = lado * Math.PI / 2; g.add(v);
      const mj = moldura(1.0, 2.0, 0.2, 0.15, OCRE); mj.position.set(lado * (L / 2), 4.6, z); mj.rotation.y = lado * Math.PI / 2; g.add(mj);
      caixa(0.5, 0.75, P - 0.4, PEDRA, lado * (L / 2 + 0.1), 0, -P / 2, g);
    }
    // telhado: prisma com telhas + cumeeira + beiral
    const tp = new THREE.Shape(); tp.moveTo(-L / 2 - 0.6, 0); tp.lineTo(L / 2 + 0.6, 0); tp.lineTo(0, 3.6); tp.lineTo(-L / 2 - 0.6, 0);
    const tt = TX('telha', [1, 1]); tt.repeat.set(0.45, 0.45);
    m(new THREE.ExtrudeGeometry(tp, { depth: P - 0.2, bevelEnabled: false }), mat({ map: tt, roughness: 0.75 }), 0, A, -P + 0.1, g);
    const cum = m(new THREE.CylinderGeometry(0.16, 0.16, P - 0.2, 6), mat({ color: '#6a3824' }), 0, A + 3.62, -P / 2, g); cum.rotation.x = Math.PI / 2;
    // torres
    const sinos = [];
    for (const lado of [-1, 1]) {
      const tw = 3.1, th = 13.4, x = lado * (L / 2 + tw / 2 - 0.05), z0 = -tw / 2 + 0.35, gt = new THREE.Group(); gt.position.set(x, 0, z0); g.add(gt);
      caixa(tw, th, tw, cal(1, 1), 0, 0, 0, gt);
      caixa(tw + 0.3, 0.8, tw + 0.3, PEDRA, 0, 0, 0, gt);
      for (const cx of [-tw / 2 + 0.18, tw / 2 - 0.18]) caixa(0.42, th - 0.8, 0.2, OCRE, cx, 0.8, tw / 2 + 0.05, gt);
      caixa(tw + 0.45, 0.22, tw + 0.45, OCRE, 0, A - 0.2, 0, gt); caixa(tw + 0.6, 0.2, tw + 0.6, OCRE, 0, A + 0.02, 0, gt);
      caixa(tw + 0.5, 0.25, tw + 0.5, OCRE, 0, th, 0, gt); caixa(tw + 0.7, 0.2, tw + 0.7, OCRE, 0, th + 0.25, 0, gt);
      // janelinhas da torre (frente)
      for (const [y, w_, h_] of [[3.6, 0.7, 1.4], [7.2, 0.5, 1.0], [10.6, 0.8, 1.6]]) { const v = vao(w_, h_, 0.04, ESC); v.position.set(0, y, tw / 2 + 0.01); gt.add(v);
        const mj = moldura(w_, h_, 0.14, 0.12, OCRE); mj.position.set(0, y, tw / 2); gt.add(mj); }
      // campanário: 4 faces com arco + pilares nos cantos
      const yb = th + 0.45, bw = 2.7, bh = 3.0, gb = new THREE.Group(); gb.position.y = yb; gt.add(gb);
      for (let k = 0; k < 4; k++) {
        const face = new THREE.Shape(); face.moveTo(-bw / 2, 0); face.lineTo(bw / 2, 0); face.lineTo(bw / 2, bh); face.lineTo(-bw / 2, bh); face.lineTo(-bw / 2, 0);
        const furo = arco(1.35, 2.3, new THREE.Path()); furo.getPoints(); face.holes.push(new THREE.Path(arco(1.35, 2.3).getPoints(12).map((p) => new THREE.Vector2(p.x, p.y + 0.25))));
        const tfc = porMetro(TX('cal', [1, 1]), bw, bh * 1.5); tfc.offset.set(0.5, 0);
        const ms = m(new THREE.ExtrudeGeometry(face, { depth: 0.3, bevelEnabled: false, curveSegments: 10 }), mat({ map: tfc }), 0, 0, 0, null);
        const pf = new THREE.Group(); pf.rotation.y = k * Math.PI / 2; ms.position.z = bw / 2 - 0.3; pf.add(ms); gb.add(pf);
        const mj = moldura(1.35, 2.3, 0.14, 0.1, OCRE); mj.position.set(0, 0.25, bw / 2); pf.add(mj);
        const parapeito = caixa(1.35, 0.5, 0.08, FERRO, 0, 0.25, bw / 2 - 0.1, pf, false); parapeito.material = mat({ color: '#1c1a18', transparent: true, opacity: 0.85 });
      }
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) caixa(0.32, bh, 0.32, OCRE, cx * (bw / 2), 0, cz * (bw / 2), gb);
      const piv = new THREE.Group(); piv.position.set(0, bh - 0.3, 0); gb.add(piv); const sn = sino(); sn.position.y = -0.62; sn.scale.setScalar(1.6); piv.add(sn);
      caixa(1.8, 0.1, 0.1, mat({ color: '#3b2a1c' }), 0, bh - 0.32, 0, gb);
      sinos.push(piv); alvos[lado < 0 ? 'sino_e' : 'sino_d'] = sn; alvos[lado < 0 ? 'torre_e' : 'torre_d'] = gb;
      caixa(bw + 0.5, 0.22, bw + 0.5, OCRE, 0, bh, 0, gb); caixa(bw + 0.7, 0.18, bw + 0.7, OCRE, 0, bh + 0.22, 0, gb);
      // pinhas nos cantos + coruchéu de 4 águas com azulejo + cruz
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { caixa(0.3, 0.3, 0.3, OCRE, cx * (bw / 2 + 0.1), bh + 0.4, cz * (bw / 2 + 0.1), gb); m(new THREE.ConeGeometry(0.16, 0.6, 6), OCRE, cx * (bw / 2 + 0.1), bh + 1.0, cz * (bw / 2 + 0.1), gb); }
      const ta = TX('telha', [1, 1]); ta.repeat.set(1.5, 1.5);
      const cone = m(new THREE.ConeGeometry(1.95, 2.9, 4, 1), mat({ map: ta, roughness: 0.55 }), 0, bh + 0.4 + 1.45, 0, gb); cone.rotation.y = Math.PI / 4;
      m(new THREE.SphereGeometry(0.2, 8, 6), OCRE, 0, bh + 3.4, 0, gb);
      caixa(0.1, 1.1, 0.1, FERRO, 0, bh + 3.5, 0, gb); caixa(0.55, 0.09, 0.09, FERRO, 0, bh + 4.15, 0, gb);
    }
    // lampiões de parede ao lado da porta
    const lamp = [];
    for (const lado of (s.lampioes === false ? [] : [-1, 1])) {
      const x = lado * 1.95, y = 3.3;
      caixa(0.06, 0.06, 0.5, FERRO, x, y + 0.42, 0.25, g); caixa(0.32, 0.06, 0.32, FERRO, x, y + 0.42, 0.5, g);
      const vidro = caixa(0.24, 0.38, 0.24, mat({ color: '#ffd59a', emissive: '#ffb860', emissiveIntensity: 1.6 }), x, y, 0.5, g, false);
      m(new THREE.ConeGeometry(0.22, 0.2, 4), FERRO, x, y + 0.58, 0.5, g).rotation.y = Math.PI / 4;
      const L_ = new THREE.PointLight('#ffb867', 2.2 * ctx.multLuz, 6, 2); L_.position.set(x, y + 0.2, 0.75); g.add(L_);
      lamp.push([L_, halo(g, x, y + 0.2, 0.6, 1.3), vidro]); if (lado < 0) alvos.lampiao_e = vidro;
    }
    // degraus e velas
    for (let i = 0; i < 3; i++) caixa(5.2 - i * 0.5, 0.18, 0.9 - i * 0.2, PEDRA, 0, i * 0.18, 0.55 + (2 - i) * 0.3, g);
    const velas = [];
    for (let i = 0; i < 9; i++) { const x = (i < 5 ? -1 : 1) * (1.6 + (i % 5) * 0.14), z = 0.35 + (i % 3) * 0.12;
      caixa(0.04, 0.12 + (i % 3) * 0.05, 0.04, mat({ color: '#e6dcc4' }), x, 0.54, z, g, false);
      velas.push(halo(g, x, 0.54 + 0.17 + (i % 3) * 0.05, z, 0.22, '#ffcf8a', 0.9)); }
    let abre = s.porta ?? 0, amp = s.sinos ?? 0.15;
    return { obj: g, alvos, luz: luzInt,
      props: { porta: (v) => (abre = v), sinos: (v) => (amp = v) },
      tick: (t) => {
        for (const [piv, lado] of portas) piv.rotation.y = lado * rad(100) * abre;
        luzInt.intensity = 6 * ctx.multLuz * abre;
        sinos.forEach((p, i) => (p.rotation.x = amp * 0.35 * Math.sin(t * 2.1 + i * 1.3)));
        lamp.forEach(([L_, h], i) => { const f = 0.85 + 0.15 * ruido(t * 6 + i * 3, 4); L_.intensity = 2.2 * ctx.multLuz * f; h.material.opacity = 0.55 * f; });
        velas.forEach((h, i) => { const f = 0.7 + 0.3 * ruido(t * 9 + i, 2); h.material.opacity = 0.9 * f; h.scale.setScalar(0.22 * (0.9 + 0.2 * f)); });
      } };
  },

  /** Chão: terra vermelha, adro de pé-de-moleque, caminho de pedras, capim, folhas, poças. s.adro [x0,z0,x1,z1], s.caminho [x0,z0,x1,z1], s.evitar [[x0,z0,x1,z1]…] */
  adro_ps2(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 4), tam = s.tamanho ?? 160;
    const chao = m(new THREE.PlaneGeometry(tam, tam), mat({ map: TX('terra', [tam / 6, tam / 6], 512, 512), roughness: 0.95 }), 0, 0, 0, g, false); chao.rotation.x = -Math.PI / 2;
    const dentro = (x, z, [a, b, c, d]) => x > a && x < c && z > b && z < d;
    const areas = [s.adro ?? [-8, 0.3, 8, 10], s.caminho ?? [-1.6, 10, 1.6, 40]];
    // pedras (instanciadas, cores variadas)
    const pedras = []; for (const ar of areas) { const [a, b, c, d] = ar; for (let x = a; x < c; x += 0.42) for (let z = b; z < d; z += 0.42) pedras.push([x + (r() - 0.5) * 0.12, z + (r() - 0.5) * 0.12]); }
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.22, 0), mat({ roughness: 0.8 }), pedras.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    pedras.forEach(([x, z], i) => { o.position.set(x, -0.02, z); o.rotation.set((r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.3); o.scale.set(0.95 + r() * 0.4, 0.28, 0.95 + r() * 0.4); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      const k = 0.09 + r() * 0.09; c.setRGB(k * (1.05 + r() * 0.2), k, k * (0.82 + r() * 0.1)); if (r() < 0.12) c.setRGB(0.07, 0.08, 0.05); im.setColorAt(i, c); });
    im.receiveShadow = true; g.add(im);
    // capim (planos cruzados com alfa)
    const nC = s.capim ?? 2200, geoC = new THREE.PlaneGeometry(0.7, 0.5); geoC.translate(0, 0.25, 0);
    const matC = mat({ map: TX('capim', [1, 1], 128, 96), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });
    const cap = new THREE.InstancedMesh(geoC, matC, nC * 2); let k = 0;
    const evitar = [...areas, ...(s.evitar ?? [])];
    for (let i = 0; i < nC; i++) { let x, z, ok = false; for (let t = 0; t < 10 && !ok; t++) { x = (r() - 0.5) * 70; z = (r() - 0.5) * 70 - 5; ok = !evitar.some((ar) => dentro(x, z, ar)); }
      if (!ok) continue; const sc = 0.6 + r() * 1.1, ry = r() * 3;
      for (const extra of [0, Math.PI / 2]) { o.position.set(x, 0, z); o.rotation.set(0, ry + extra, 0); o.scale.setScalar(sc); o.updateMatrix(); cap.setMatrixAt(k, o.matrix); c.setHSL(0.2 + r() * 0.05, 0.3, 0.35 + r() * 0.2); cap.setColorAt(k++, c); } }
    // capim entre as pedras do adro (bordas)
    for (let i = 0; i < 300; i++) { const [a, b, c_, d] = areas[r() < 0.7 ? 0 : 1]; const x = a + r() * (c_ - a), z = b + r() * (d - b); o.position.set(x, 0, z); o.rotation.set(0, r() * 3, 0); o.scale.setScalar(0.25 + r() * 0.3); o.updateMatrix(); if (k < nC * 2) { cap.setMatrixAt(k, o.matrix); c.setHSL(0.22, 0.3, 0.32); cap.setColorAt(k++, c); } }
    cap.count = k; g.add(cap);
    // folhas secas
    const nF = 500, fol = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.08), mat({ side: THREE.DoubleSide, roughness: 1 }), nF);
    for (let i = 0; i < nF; i++) { o.position.set((r() - 0.5) * 30, 0.02, (r() - 0.5) * 24 + 4); o.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6); o.scale.setScalar(0.8 + r()); o.updateMatrix(); fol.setMatrixAt(i, o.matrix);
      c.setHSL(0.06 + r() * 0.06, 0.55, 0.22 + r() * 0.15); fol.setColorAt(i, c); }
    g.add(fol);
    // poças (escuras, lisas)
    for (const [x, z, w, d] of s.pocas ?? [[3.2, 6.5, 1.6, 0.9], [-4.5, 3.0, 1.1, 0.7], [0.8, 14, 1.3, 0.8], [-0.9, 21, 0.9, 0.6]]) {
      const p = m(new THREE.CircleGeometry(0.5, 14), mat({ color: '#6a6e70', roughness: 0.05, metalness: 0.6 }), x, 0.04, z, g, false); p.rotation.x = -Math.PI / 2; p.scale.set(w, d, 1); }
    return { obj: g, props: {} };
  },

  /** Cruzeiro: cruz alta de madeira sobre pedestal em degraus, pano branco que balança. */
  cruzeiro(ctx, s) {
    const g = new THREE.Group(), MAD = mat({ color: '#4a3424', roughness: 0.9 }), PEDRA = mat({ map: TX('pedra', [1, 1]) });
    for (let i = 0; i < 3; i++) caixa(2.2 - i * 0.6, 0.35, 2.2 - i * 0.6, PEDRA, 0, i * 0.35, 0, g);
    caixa(0.28, 6.2, 0.28, MAD, 0, 1.05, 0, g); caixa(2.4, 0.26, 0.26, MAD, 0, 5.4, 0, g);
    const pano = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6, 2, 8), mat({ color: '#d9d4c8', side: THREE.DoubleSide, roughness: 1 }));
    pano.geometry.translate(0, -0.8, 0); pano.position.set(0, 5.4, 0.16); pano.castShadow = true; g.add(pano);
    const base = pano.geometry.attributes.position.array.slice();
    return { obj: g, props: {}, tick: (t) => { const p = pano.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = base[i * 3 + 1]; p.array[i * 3 + 2] = base[i * 3 + 2] + Math.sin(t * 1.6 + y * 3) * 0.06 * (-y); } p.needsUpdate = true; } };
  },

  /** Postes de madeira com fiação caída (catenária). s.pontos [[x,z]…], s.altura. Primeiro poste com luminária acesa (s.luz). */
  poste_fiacao(ctx, s) {
    const g = new THREE.Group(), H = s.altura ?? 8, pts = s.pontos ?? [[-10, 12], [-10, -2], [-10, -16]];
    const MAD = mat({ color: '#4c4036', roughness: 0.95 }), FIO = mat({ color: '#141414', roughness: 0.6 }), POR = mat({ color: '#cfd6d0', roughness: 0.3 });
    const topo = [];
    pts.forEach(([x, z], i) => { m(new THREE.CylinderGeometry(0.11, 0.16, H, 6), MAD, x, H / 2, z, g); caixa(1.6, 0.12, 0.12, MAD, x, H - 0.6, z, g);
      for (const dx of [-0.65, 0, 0.65]) { m(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 6), POR, x + dx, H - 0.42, z, g); }
      topo.push([x, z]);
      if (i === 0 && s.luz !== false) { caixa(0.08, 0.08, 1.2, MAD, x, H - 1.6, z + 0.6, g); const cup = m(new THREE.ConeGeometry(0.28, 0.2, 8, 1, true), mat({ color: '#2c3a34', side: THREE.DoubleSide }), x, H - 1.6, z + 1.2, g);
        m(new THREE.SphereGeometry(0.09, 8, 6), mat({ color: '#fff2d0', emissive: '#ffd08a', emissiveIntensity: 2 }), x, H - 1.72, z + 1.2, g, false); halo(g, x, H - 1.72, z + 1.2, 1.6, '#ffdca8', 0.6);
        const L_ = new THREE.PointLight('#ffcf8a', 3 * ctx.multLuz, 12, 2); L_.position.set(x, H - 1.9, z + 1.2); g.add(L_); }
    });
    for (let i = 0; i < topo.length - 1; i++) for (const dx of [-0.65, 0, 0.65]) {
      const [x0, z0] = topo[i], [x1, z1] = topo[i + 1], meio = new THREE.Vector3((x0 + x1) / 2 + dx, H - 0.35 - 0.9, (z0 + z1) / 2);
      const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0 + dx, H - 0.35, z0), meio, new THREE.Vector3(x1 + dx, H - 0.35, z1));
      m(new THREE.TubeGeometry(curva, 16, 0.022, 4), FIO, 0, 0, 0, g, false);
    }
    if (s.ate) { const [x0, z0] = topo[0], [x1, y1, z1] = s.ate;     // ramal até a igreja
      m(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, H - 0.35, z0), new THREE.Vector3((x0 + x1) / 2, Math.min(H, y1) - 1.2, (z0 + z1) / 2), new THREE.Vector3(x1, y1, z1)), 16, 0.02, 4), FIO, 0, 0, 0, g, false); }
    return { obj: g, props: {} };
  },

  /** Cemitério: muro baixo caiado, gradil de ferro, lápides variadas, cruzes, um jazigo com frontão, vasos de flores. s.area [x0,z0,x1,z1]. */
  cemiterio(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 8), [x0, z0, x1, z1] = s.area ?? [10, -16, 22, 6];
    const CAL = mat({ map: TX('cal', [4, 1]) }), LAP = mat({ map: TX('lapide', [1, 1], 64, 128) }), FERRO = mat({ color: '#181614', roughness: 0.5, metalness: 0.6 });
    const ESC = mat({ color: '#0e0c0b' }), OCRE = mat({ map: TX('ocre', [1, 1]) });
    // muro só do lado do adro (x0), com gradil
    caixa(0.4, 1.0, z1 - z0, CAL, x0, 0, (z0 + z1) / 2, g); caixa(0.55, 0.1, z1 - z0 + 0.1, OCRE, x0, 1.0, (z0 + z1) / 2, g);
    const nb = Math.floor((z1 - z0) / 0.22), barras = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), FERRO, nb), o = new THREE.Object3D();
    for (let i = 0; i < nb; i++) { o.position.set(x0, 1.55, z0 + 0.1 + i * 0.22); o.updateMatrix(); barras.setMatrixAt(i, o.matrix); } g.add(barras);
    caixa(0.05, 0.05, z1 - z0, FERRO, x0, 1.95, (z0 + z1) / 2, g);
    // túmulos em fileiras
    for (let z = z0 + 1.5; z < z1 - 1; z += 2.4) for (let x = x0 + 1.6; x < x1 - 0.5; x += 2.0) {
      if (r() < 0.12) continue; const jx = x + (r() - 0.5) * 0.4, jz = z + (r() - 0.5) * 0.3, tipo = r(), inc = (r() - 0.5) * 0.25;
      const t = new THREE.Group(); t.position.set(jx, 0, jz); t.rotation.set(inc * 0.4, -Math.PI / 2 + (r() - 0.5) * 0.15, inc); g.add(t);
      caixa(0.9, 0.2, 1.8, LAP, 0, 0, -0.9, t);
      if (tipo < 0.45) { const sh = arco(0.6, 1.0); m(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 8 }), LAP, 0, 0, 0, t); }
      else if (tipo < 0.8) { caixa(0.1, 1.2, 0.1, FERRO, 0, 0, 0.05, t); caixa(0.55, 0.08, 0.08, FERRO, 0, 0.82, 0.05, t); }
      else { caixa(0.7, 0.7, 0.15, LAP, 0, 0, 0.05, t); caixa(0.12, 0.6, 0.12, LAP, 0, 0.7, 0.05, t); caixa(0.4, 0.12, 0.12, LAP, 0, 1.05, 0.05, t); }
      if (r() < 0.4) { caixa(0.12, 0.16, 0.12, mat({ color: '#6d6a60' }), 0.25, 0.2, -0.3, t); const fl = m(new THREE.IcosahedronGeometry(0.11, 0), mat({ color: r() < 0.5 ? '#8a2a2a' : '#c8b84a', flatShading: true }), 0.25, 0.45, -0.3, t); }
    }
    // jazigo
    const jx = x1 - 2.2, jz = z0 + 3, J = new THREE.Group(); J.position.set(jx, 0, jz); J.rotation.y = -Math.PI / 2; g.add(J);
    caixa(2.4, 2.6, 3, CAL, 0, 0, 0, J); caixa(2.7, 0.2, 3.3, OCRE, 0, 2.6, 0, J);
    const tri = new THREE.Shape(); tri.moveTo(-1.35, 0); tri.lineTo(1.35, 0); tri.lineTo(0, 0.9); tri.lineTo(-1.35, 0);
    m(new THREE.ExtrudeGeometry(tri, { depth: 0.25, bevelEnabled: false }), OCRE, 0, 2.8, 1.3, J);
    const p = vao(1.0, 1.9, 0.05, ESC); p.position.set(0, 0, 1.51); J.add(p);
    caixa(0.1, 0.8, 0.1, FERRO, 0, 3.65, 1.4, J); caixa(0.45, 0.08, 0.08, FERRO, 0, 4.15, 1.4, J);
    return { obj: g, props: {} };
  },

  /** Palmeira-imperial: tronco liso cinza, palmito verde, coroa de frondes caídas que balançam. s.altura */
  palmeira_imperial(ctx, s) {
    const g = new THREE.Group(), H = s.altura ?? 14, r = rng(s.seed ?? 3);
    m(new THREE.CylinderGeometry(0.22, 0.32, H, 8), mat({ color: '#9a978e', roughness: 0.8 }), 0, H / 2, 0, g);
    for (let y = 0.5; y < H; y += 0.6) m(new THREE.TorusGeometry(0.26 - y * 0.004, 0.015, 3, 8), mat({ color: '#7c7970' }), 0, y, 0, g, false).rotation.x = Math.PI / 2;
    m(new THREE.CylinderGeometry(0.2, 0.24, 1.8, 8), mat({ color: '#56703a', roughness: 0.6 }), 0, H + 0.9, 0, g);
    const coroa = new THREE.Group(); coroa.position.y = H + 1.7; g.add(coroa);
    const matF = mat({ map: TX('fronde', [1, 1], 96, 256), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), fr = [];
    const n = s.frondes ?? 14;
    for (let i = 0; i < n; i++) { const piv = new THREE.Group(); piv.rotation.y = (i / n) * Math.PI * 2 + r() * 0.3; coroa.add(piv);
      const geo = new THREE.PlaneGeometry(1.3, 3.6, 1, 6); geo.translate(0, 1.8, 0);
      const pa = geo.attributes.position; for (let k = 0; k < pa.count; k++) { const y = pa.getY(k); pa.setZ(k, y * y * 0.11); } geo.rotateX(-Math.PI / 2); geo.computeVertexNormals();
      const f = m(geo, matF, 0, 0, 0, piv); f.rotation.x = -rad(20 + r() * 35); fr.push([f, f.rotation.x, r() * 6]); }
    return { obj: g, props: {}, tick: (t) => fr.forEach(([f, x0, fa]) => (f.rotation.x = x0 + 0.05 * Math.sin(t * 1.3 + fa))) };
  },

  /** Árvore de copa larga (mangueira): tronco com galhos e copa em blocos facetados de dois verdes. s.altura, s.seed */
  arvore_ps2(ctx, s) {
    const g = new THREE.Group(), H = s.altura ?? 7, r = rng(s.seed ?? 5), TR = mat({ color: '#3e3026', roughness: 1, flatShading: true });
    m(new THREE.CylinderGeometry(0.22, 0.38, H * 0.5, 6), TR, 0, H * 0.25, 0, g);
    const copa = new THREE.Group(); copa.position.y = H * 0.55; g.add(copa);
    for (let i = 0; i < 5; i++) { const a = r() * 6.28, gal = m(new THREE.CylinderGeometry(0.06, 0.13, H * 0.3, 5), TR, Math.cos(a) * 0.5, H * 0.1, Math.sin(a) * 0.5, copa); gal.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
    const verdes = ['#34482c', '#3f5733', '#2b3c25', '#4a6239'];
    for (let i = 0; i < (s.blocos ?? 12); i++) { const R = H * (0.13 + r() * 0.09), a = r() * 6.28, d = r() * H * 0.28;
      const b = m(new THREE.IcosahedronGeometry(R, 0), mat({ color: verdes[i % 4], roughness: 0.95, flatShading: true }), Math.cos(a) * d, H * (0.12 + r() * 0.3), Math.sin(a) * d, copa);
      b.scale.y = 0.75; b.rotation.set(r() * 3, r() * 3, 0); }
    return { obj: g, props: {}, tick: (t) => { copa.rotation.z = 0.012 * Math.sin(t * 0.9 + (s.seed ?? 0)); copa.rotation.x = 0.01 * Math.sin(t * 0.7); } };
  },

  /** Banco de praça de madeira com pés de ferro. */
  banco_ps2(ctx, s) {
    const g = new THREE.Group(), MAD = mat({ color: '#5c4030', roughness: 0.85 }), FERRO = mat({ color: '#1d1c1a', metalness: 0.5, roughness: 0.5 });
    for (const z of [0, 0.14, 0.28]) caixa(1.8, 0.05, 0.11, MAD, 0, 0.45, z, g);
    for (const y of [0.62, 0.78]) caixa(1.8, 0.1, 0.04, MAD, 0, y, -0.06, g);
    for (const x of [-0.75, 0.75]) { caixa(0.06, 0.45, 0.4, FERRO, x, 0, 0.14, g); caixa(0.06, 0.45, 0.06, FERRO, x, 0.45, -0.06, g); }
    return { obj: g, props: {} };
  },

  /** Corvos: alguns voando em círculo (asas batendo) e alguns pousados. s.centro, s.raio, s.voando, s.pousados [[x,y,z]…] */
  corvos(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 6), PRETO = mat({ color: '#0b0b0c', roughness: 0.6, side: THREE.DoubleSide }), aves = [];
    const asa = () => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0, 0, -0.1, 0.42, 0, -0.05], 3)); geo.computeVertexNormals(); return geo; };
    const ave = () => { const b = new THREE.Group(); const corpo = m(new THREE.ConeGeometry(0.06, 0.34, 4), PRETO, 0, 0, 0, b); corpo.rotation.x = Math.PI / 2;
      m(new THREE.SphereGeometry(0.05, 5, 4), PRETO, 0, 0.02, 0.16, b); const e = m(asa(), PRETO, 0.03, 0, 0, b), d = m(asa(), PRETO, -0.03, 0, 0, b); d.scale.x = -1; return [b, e, d]; };
    const [cx, cy, cz] = s.centro ?? [0, 16, -6];
    for (let i = 0; i < (s.voando ?? 7); i++) { const [b, e, d] = ave(); g.add(b); aves.push({ b, e, d, R: (s.raio ?? 7) * (0.6 + r() * 0.7), w: (0.35 + r() * 0.25) * (r() < 0.3 ? -1 : 1), f: r() * 6, h: (r() - 0.5) * 3, bat: 7 + r() * 3 }); }
    const pous = (s.pousados ?? []).map(([x, y, z], i) => { const [b, e, d] = ave(); b.position.set(x, y + 0.06, z); b.rotation.y = r() * 6; e.rotation.z = d.rotation.z = -1.3; g.add(b); return { b, f: r() * 6 }; });
    return { obj: g, props: {}, tick: (t) => {
      for (const a of aves) { const ang = a.f + a.w * t, x = cx + Math.cos(ang) * a.R, z = cz + Math.sin(ang) * a.R, y = cy + a.h + Math.sin(t * 0.7 + a.f) * 0.6;
        a.b.position.set(x, y, z); a.b.rotation.y = -ang + (a.w > 0 ? Math.PI : 0); a.b.rotation.z = a.w > 0 ? -0.25 : 0.25;
        const bat = Math.sin(t * a.bat + a.f), plana = (Math.sin(t * 0.5 + a.f) > 0.3) ? 0.15 : 1; a.e.rotation.z = bat * 0.7 * plana; a.d.rotation.z = -bat * 0.7 * plana; }
      for (const p of pous) p.b.rotation.y = p.f + (Math.sin(t * 0.8 + p.f) > 0.6 ? 0.6 : 0);
    } };
  },

  /** Céu: cúpula com nuvens que correm devagar + morros facetados no horizonte (somem na névoa). */
  ceu_ps2(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 2);
    const tx = TX('ceu', [2, 1], 1024, 256);
    const dom = new THREE.Mesh(new THREE.SphereGeometry(s.raio ?? 300, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false }));
    g.add(dom);
    const R = s.raio_morros ?? 120, n = 48, geo = new THREE.CylinderGeometry(R, R, 1, n, 1, true), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) if (pa.getY(i) > 0) { const a = Math.atan2(pa.getZ(i), pa.getX(i)); pa.setY(i, 6 + 22 * Math.abs(Math.sin(a * 2.3 + 1)) * (0.5 + 0.5 * Math.sin(a * 5.1)) + r() * 6); } else pa.setY(i, -2);
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, mat({ color: '#4d5a48', side: THREE.BackSide, flatShading: true, roughness: 1 })));
    return { obj: g, props: {}, tick: (t) => { tx.offset.x = t * 0.0015; } };
  },
};
