// Shopping a céu aberto (Claude, 29/11): refeito do zero a partir de referencias/patio-turquesa/ref-01.png,
// sem usar pecas-galeria.js. Peças "shop_*". Texturas próprias em canvas (tamanho livre), tudo com semente.
// shop_ceu, shop_piso (espelho + mosaico), shop_galeria (andares com vitrines, faixas de letreiro e guarda-corpo),
// shop_torre (vidro), shop_marco (escadas rolantes + torre com cúpula), shop_canteiro, shop_palmeira, shop_sebe.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rng } from './util.js';

const CACHE = new Map();
function tela(chave, w, h, desenhar) {
  if (!CACHE.has(chave)) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    desenhar(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    CACHE.set(chave, t);
  }
  return CACHE.get(chave);
}
const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
const PAL = ['#ff4fa3', '#ffd23f', '#3ec6ff', '#7cff6b', '#ff7a3d', '#b46bff', '#ffffff', '#2b6cff'];
const NOMES = ['MODA', 'CAFÉ', 'SOL', 'PIXEL', 'MAR', 'NOVA', 'TECH', 'LUZ', 'BRISA', 'ONDA', 'AURA', 'FLOR', 'ÓTICA', 'TOY', 'JOIA', 'GAME'];

// ---------------- texturas ----------------
function texCeu() {
  return tela('ceu4', 2048, 1024, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#060c3a'); gr.addColorStop(0.3, '#0f1f86'); gr.addColorStop(0.48, '#1d3bb4');
    gr.addColorStop(0.58, '#3b62cf'); gr.addColorStop(0.62, '#6f8fdc'); gr.addColorStop(1, '#6f8fdc');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const r = rng(7);
    // brilho da lua (alto, centro-direita)
    const lx = W * (0.75), ly = H * 0.16;
    let rg = g.createRadialGradient(lx, ly, 0, lx, ly, W * 0.22);
    rg.addColorStop(0, 'rgba(220,230,255,0.75)'); rg.addColorStop(0.3, 'rgba(160,180,255,0.3)'); rg.addColorStop(1, 'rgba(120,140,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    // nuvens finas em faixas perto do horizonte
    g.save(); g.filter = 'blur(6px)';
    for (let i = 0; i < 60; i++) { // bancos de nuvem difusos
      const y = H * (0.36 + r() * 0.24), x = r() * W;
      const rg2 = g.createRadialGradient(x, y, 0, x, y, 120 + r() * 220);
      rg2.addColorStop(0, `rgba(160,180,245,${0.05 + r() * 0.08})`); rg2.addColorStop(1, 'rgba(175,195,250,0)');
      g.fillStyle = rg2; g.beginPath(); g.ellipse(x, y, 340, 70 + r() * 60, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 260; i++) {
      const y = H * (0.3 + r() * 0.3), x = r() * W, w = 40 + r() * 200, h = 2 + r() * 7;
      g.fillStyle = `rgba(210,222,255,${0.03 + r() * 0.12})`;
      g.beginPath(); g.ellipse(x, y, w, h, (r() - 0.5) * 0.15, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // estrelas
    for (let i = 0; i < 2600; i++) {
      const y = r() * H * 0.55, x = r() * W, s = r() < 0.05 ? 1.4 : 0.7;
      g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; g.fillRect(x, y, s, s);
    }
  });
}

function texPiso(seed) {
  return tela('piso' + seed, 1024, 1024, (g, W, H) => {
    const r = rng(seed); const N = 16, c = W / N;
    const cores = ['#2eb8ad', '#3cc9bf', '#1f9a8c', '#55d6c6', '#178a86', '#4bbfd6', '#6fe0cf', '#2f9fc0', '#22957a', '#5ccfb0', '#1b8f6e', '#3bb08f'];
    g.fillStyle = '#9fe0d8'; g.fillRect(0, 0, W, H);
    const ocup = Array.from({ length: N }, () => Array(N).fill(false));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (ocup[y][x]) continue;
      let w = 1 + (r() < 0.35 ? 1 : 0), h = 1 + (r() < 0.25 ? 1 : 0);
      if (x + w > N || ocup[y][x + w - 1]) w = 1; if (y + h > N) h = 1;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ocup[y + j][x + i] = true;
      const cor = cores[Math.floor(r() * cores.length)];
      const gr = g.createLinearGradient(x * c, y * c, (x + w) * c, (y + h) * c);
      gr.addColorStop(0, cor); gr.addColorStop(1, shade(cor, -18 + r() * 30));
      g.fillStyle = gr; g.fillRect(x * c + 1.5, y * c + 1.5, w * c - 3, h * c - 3);
      // brilho de verniz
      g.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.12})`; g.fillRect(x * c + 4, y * c + 4, w * c - 8, 3);
    }
  });
}
function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, v + d));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function cartaz(g, x, y, w, h, r) {
  const a = PAL[Math.floor(r() * PAL.length)], b = PAL[Math.floor(r() * PAL.length)];
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  for (let i = 0; i < 3; i++) { // manchas/figuras
    g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.4})`;
    g.beginPath(); g.ellipse(x + r() * w, y + r() * h, w * (0.1 + r() * 0.2), h * (0.08 + r() * 0.15), 0, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(20,20,40,0.55)'; g.fillRect(x + w * 0.1, y + h * 0.78, w * 0.8, h * 0.06);
}

function texVitrine(seed, terreo) {
  return tela(`vit${seed}${terreo}`, 1024, 512, (g, W, H) => {
    const r = rng(seed); const lojas = 4, lw = W / lojas;
    g.fillStyle = '#d9dcdc'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < lojas; i++) {
      const x0 = i * lw + 10, x1 = (i + 1) * lw - 10;
      // interior iluminado
      const gr = g.createLinearGradient(0, 60, 0, H);
      gr.addColorStop(0, '#fff6e6'); gr.addColorStop(1, '#e8d8c8');
      g.fillStyle = gr; g.fillRect(x0, 70, x1 - x0, H - 70);
      // cartazes / produtos
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const w = (x1 - x0) / n - 12;
        cartaz(g, x0 + 6 + k * (w + 12), 110 + r() * 40, w, H * (0.35 + r() * 0.3), r);
      }
      // prateleiras
      g.fillStyle = 'rgba(90,90,110,0.35)';
      for (let k = 0; k < 3; k++) g.fillRect(x0, H - 60 - k * 70, x1 - x0, 5);
      // caixilhos
      g.strokeStyle = '#9fa6ab'; g.lineWidth = 8; g.strokeRect(x0, 70, x1 - x0, H - 70);
      g.lineWidth = 4; g.beginPath(); g.moveTo((x0 + x1) / 2, 70); g.lineTo((x0 + x1) / 2, H); g.stroke();
      // letreiro da loja
      const c = PAL[Math.floor(r() * PAL.length)];
      g.fillStyle = '#1c2a6a'; g.fillRect(x0 + 20, 12, x1 - x0 - 40, 46);
      g.fillStyle = c; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(NOMES[Math.floor(r() * NOMES.length)], (x0 + x1) / 2, 36);
      // reflexo no vidro
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath(); g.moveTo(x0 + 30, H); g.lineTo(x0 + 90, 70); g.lineTo(x0 + 120, 70); g.lineTo(x0 + 60, H); g.fill();
    }
    if (terreo) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, H - 14, W, 14); }
  });
}

function texFaixa(seed) { // faixa ciano iluminada com placas de lojas
  return tela('faixa' + seed, 2048, 128, (g, W, H) => {
    const r = rng(seed);
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7ff0ff'); gr.addColorStop(0.5, '#25c2ee'); gr.addColorStop(1, '#0f8fd0');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    let x = 10;
    while (x < W - 80) {
      const w = 120 + r() * 220;
      const tipo = r();
      if (tipo < 0.55) { // texto pintado direto na faixa
        g.fillStyle = r() < 0.5 ? '#ffffff' : '#0c2c6e'; g.font = `bold ${44 + r() * 20 | 0}px Arial`;
        g.textBaseline = 'middle'; g.fillText(NOMES[Math.floor(r() * NOMES.length)], x, H / 2 + 2);
      } else { // placa colorida
        const c = PAL[Math.floor(r() * PAL.length)];
        g.fillStyle = c; g.fillRect(x, 18, w * 0.8, H - 36);
        g.fillStyle = '#ffffff'; g.font = 'bold 40px Arial'; g.textBaseline = 'middle';
        g.fillText(NOMES[Math.floor(r() * NOMES.length)], x + 12, H / 2 + 2);
      }
      x += w + 30;
    }
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5);
  });
}

function texVidro(seed, cor = '#4f9fb4') {
  return tela(`vidro${seed}${cor}`, 512, 1024, (g, W, H) => {
    const r = rng(seed);
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, shade(cor, 40)); gr.addColorStop(0.5, cor); gr.addColorStop(1, shade(cor, -30));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const cx = 12, cy = 48, pw = W / cx, ph = H / cy;
    for (let y = 0; y < cy; y++) for (let x = 0; x < cx; x++) {
      const v = r();
      g.fillStyle = v < 0.05 ? 'rgba(255,240,200,0.35)' : v < 0.25 ? 'rgba(20,50,80,0.18)' : `rgba(255,255,255,${r() * 0.1})`;
      g.fillRect(x * pw + 2, y * ph + 2, pw - 4, ph - 4);
    }
    g.fillStyle = 'rgba(210,235,240,0.7)';
    for (let x = 0; x <= cx; x++) g.fillRect(x * pw - 1, 0, 2, H);
    for (let y = 0; y <= cy; y++) g.fillRect(0, y * ph - 1, W, y % 4 === 0 ? 3 : 1);
  });
}

function texPedra() {
  return tela('pedra', 512, 128, (g, W, H) => {
    const r = rng(11); g.fillStyle = '#6f7378'; g.fillRect(0, 0, W, H);
    const lh = H / 3;
    for (let y = 0; y < 3; y++) for (let x = -1; x < 9; x++) {
      const w = W / 8, ox = (y % 2) * w / 2;
      const v = 150 + r() * 50 | 0;
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`; g.fillRect(x * w + ox + 3, y * lh + 3, w - 6, lh - 6);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x * w + ox + 4, y * lh + 4, w - 8, 4);
    }
  });
}

function texFolha() {
  return tela('folha', 256, 1024, (g, W, H) => {
    g.clearRect(0, 0, W, H); const r = rng(5); const cx = W / 2;
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = H - 40 - t * (H - 60);
      const len = (W * 0.48) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (0.85 + r() * 0.2);
      for (const lado of [-1, 1]) {
        const gr = g.createLinearGradient(cx, y, cx + lado * len, y - len * 0.6);
        gr.addColorStop(0, '#1f6a1c'); gr.addColorStop(0.5, '#3f9e2c'); gr.addColorStop(1, r() < 0.5 ? '#7ccc45' : '#55b234');
        g.strokeStyle = gr; g.lineWidth = 15 - t * 6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + lado * len * 0.5, y - len * 0.45, cx + lado * len, y - len * 0.5); g.stroke();
      }
    }
    g.strokeStyle = '#7a8a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, 10); g.stroke();
  });
}

function texTronco() {
  return tela('tronco', 128, 512, (g, W, H) => {
    const r = rng(9); g.fillStyle = '#b9a88c'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 14 + r() * 6) {
      g.fillStyle = `rgba(80,65,45,${0.25 + r() * 0.25})`; g.fillRect(0, y, W, 3 + r() * 3);
      g.fillStyle = 'rgba(255,250,235,0.18)'; g.fillRect(0, y + 5, W, 3);
    }
  });
}

function texDegrau() {
  return tela('degrau', 128, 512, (g, W, H) => {
    g.fillStyle = '#9aa3ab'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) { g.fillStyle = '#5e666e'; g.fillRect(0, y, W, 4); }
    g.fillStyle = '#f2d23a'; g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
  });
}

// ---------------- materiais ----------------
const M = {
  std: (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o }),
};

// ---------------- peças ----------------
export const PECAS_SHOPPING = {
  shop_ceu(ctx, s) {
    const mat = new THREE.MeshBasicMaterial({ map: texCeu(), side: THREE.BackSide, fog: false, depthWrite: false });
    const geo = new THREE.SphereGeometry(s.raio ?? 150, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const m = new THREE.Mesh(geo, mat); m.rotation.y = THREE.MathUtils.degToRad(s.giro ?? 0); m.renderOrder = -10;
    const g = new THREE.Group(); g.add(m);
    return { obj: g, props: {} };
  },

  shop_piso(ctx, s) {
    const g = new THREE.Group(); const L = s.largura ?? 24, P = s.profundidade ?? 70;
    const espelho = new Reflector(new THREE.PlaneGeometry(L, P), {
      textureWidth: Math.round(ctx.W * 0.6), textureHeight: Math.round(ctx.H * 0.6), color: s.cor_espelho ?? '#8fb7c0',
    });
    espelho.rotation.x = -Math.PI / 2; espelho.position.y = -0.004; g.add(espelho);
    const t = rep(texPiso(s.seed ?? 3), L / (s.ladrilho ?? 5), P / (s.ladrilho ?? 5));
    const cobre = new THREE.Mesh(new THREE.PlaneGeometry(L, P), M.std({
      map: t, roughness: 0.35, transparent: true, opacity: s.opacidade ?? 0.72, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: s.brilho ?? 0.18,
    }));
    cobre.rotation.x = -Math.PI / 2; sombra(cobre, false, true); g.add(cobre);
    if (s.manchas !== 0) { // manchas de luz/poças claras (reflexo do céu), por cima do mosaico (renderOrder 2)
      const tm = tela('manchas3' + (s.seed ?? 3), 1024, 2048, (c, W, H) => {
        const r = rng((s.seed ?? 3) + 50); c.clearRect(0, 0, W, H); c.filter = 'blur(6px)';
        for (let i = 0; i < (s.manchas ?? 12); i++) {
          const x = r() * W, y = r() * H, w = 120 + r() * 320, h = 60 + r() * 180;
          c.fillStyle = `rgba(${150 + r() * 70 | 0},${200 + r() * 40 | 0},255,${0.4 + r() * 0.5})`;
          c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.5); c.fillRect(-w / 2, -h / 2, w, h); c.restore();
        }
        c.filter = 'none';
      });
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(L, P), new THREE.MeshBasicMaterial({
        map: s.dbg ? null : rep(tm, 4, 8), color: s.dbg ? '#ff0000' : '#ffffff', transparent: true, opacity: s.forca_manchas ?? 0.4, depthWrite: false, fog: true }));
      mm.rotation.x = -Math.PI / 2; mm.position.y = 0.006; mm.renderOrder = 2; g.add(mm);
    }
    return { obj: g, props: {} };
  },

  // Galeria: fachada voltada para +x local, ao longo de z (centrada). Lojas recuadas "recuo" m.
  shop_galeria(ctx, s) {
    const g = new THREE.Group(); const r = rng(s.seed ?? 1);
    const C = s.comprimento ?? 40, n = s.andares ?? 3, h = s.pe ?? 4.2, d = s.recuo ?? 3.2, esp = 0.55;
    const tinta = M.std({ color: s.tinta ?? '#d3d8dc', roughness: 0.6 });
    const teto = M.std({ color: '#c9d0d6', roughness: 0.8 });
    for (let i = 0; i < n; i++) {
      const y0 = i * h + (i ? esp : 0);
      // vitrines (fundo)
      const tv = rep(texVitrine((s.seed ?? 1) * 10 + i, i === 0), C / 16, 1);
      const vit = new THREE.Mesh(new THREE.PlaneGeometry(C, h - (i ? esp : 0)), M.std({ map: tv, emissive: '#ffffff', emissiveMap: tv, emissiveIntensity: s.luz_lojas ?? 0.55, roughness: 0.4 }));
      vit.rotation.y = Math.PI / 2; vit.position.set(-d, y0 + (h - (i ? esp : 0)) / 2, 0); sombra(vit, false); g.add(vit);
      // laje acima + faixa de letreiro na testa
      const yl = (i + 1) * h;
      const laje = sombra(new THREE.Mesh(new THREE.BoxGeometry(d + 0.6, esp, C), [tinta, tinta, tinta, teto, tinta, tinta]));
      laje.position.set(-d / 2 + 0.3, yl + esp / 2, 0); g.add(laje);
      const tf = rep(texFaixa((s.seed ?? 1) * 7 + i), C / 30, 1);
      const faixa = new THREE.Mesh(new THREE.PlaneGeometry(C, s.faixa ?? 1.1), M.std({ map: tf, emissive: '#ffffff', emissiveMap: tf, emissiveIntensity: 1.1 }));
      faixa.rotation.y = Math.PI / 2; faixa.position.set(0.62, yl + esp / 2, 0);
      // faixa levemente inclinada para baixo (como na referência)
      faixa.rotation.z = 0; g.add(faixa);
      const testa = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.3, C), tinta); testa.position.set(0.45, yl + esp / 2, 0); sombra(testa); g.add(testa);
      // fita de luz sob a laje
      const fita = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, C), new THREE.MeshBasicMaterial({ color: '#e8fbff' }));
      fita.position.set(0.2, yl - 0.02, 0); g.add(fita);
      // guarda-corpo de vidro (andares de cima)
      if (i >= 1) {
        const gc = new THREE.Mesh(new THREE.PlaneGeometry(C, 1.05), M.std({ color: '#9fe6f0', transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false }));
        gc.rotation.y = Math.PI / 2; gc.position.set(0.4, y0 + 0.55, 0); g.add(gc);
        const cor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, C), M.std({ color: '#d8dee2', metalness: 0.6, roughness: 0.3 }));
        cor.position.set(0.4, y0 + 1.1, 0); g.add(cor);
      }
      // pilares
      for (let z = -C / 2 + 2; z <= C / 2; z += s.vao ?? 8) {
        const p = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.45, h, 0.45), tinta)); p.position.set(0.1, i * h + h / 2, z); g.add(p);
      }
    }
    // platibanda
    const pt = sombra(new THREE.Mesh(new THREE.BoxGeometry(d + 1, 1.4, C), tinta)); pt.position.set(-d / 2 + 0.2, n * h + esp + 0.7, 0); g.add(pt);
    // placas extras (caixas coloridas salientes)
    for (const pl of s.placas ?? []) {
      const tp = tela(`placa${pl.texto}${pl.fundo}`, 512, 160, (c, W, H) => {
        c.fillStyle = pl.fundo ?? '#1f5fe0'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10);
        c.fillStyle = pl.cor ?? '#ffffff'; c.font = `bold ${pl.fonte ?? 110}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(pl.texto, W / 2, H / 2 + 6);
      });
      const [w, hh] = pl.tam ?? [3.2, 1];
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.25, hh, w), [
        M.std({ map: tp, emissive: '#ffffff', emissiveMap: tp, emissiveIntensity: 0.9 }), tinta, tinta, tinta, tinta, tinta]);
      caixa.position.set(0.75, pl.y ?? 3.4, pl.z ?? 0); if (pl.giro) caixa.rotation.y = THREE.MathUtils.degToRad(pl.giro); g.add(caixa);
    }
    return { obj: g, props: {} };
  },

  shop_torre(ctx, s) {
    const g = new THREE.Group(); const [L, A, P] = s.tam ?? [12, 50, 14];
    const tv = texVidro(s.seed ?? 2, s.cor ?? '#5aa6bd');
    const mk = (w) => M.std({ map: rep(tv, w / 12, A / 40), roughness: 0.15, metalness: 0.55, emissive: '#ffffff', emissiveMap: rep(tv, w / 12, A / 40), emissiveIntensity: s.brilho ?? 0.25 });
    const mats = [mk(P), mk(P), M.std({ color: '#9fb3bd' }), M.std({ color: '#9fb3bd' }), mk(L), mk(L)];
    const b = new THREE.Mesh(new THREE.BoxGeometry(L, A, P), mats); b.position.y = A / 2; g.add(b);
    if (s.quina) { // aresta chanfrada brilhante
      const q = new THREE.Mesh(new THREE.BoxGeometry(0.4, A, 0.4), M.std({ color: '#e6f3f6', emissive: '#bfe9f5', emissiveIntensity: 0.4 }));
      q.position.set(-L / 2, A / 2, P / 2); g.add(q);
    }
    if (s.prisma) { // lâmina inclinada de vidro
      const geo = new THREE.BufferGeometry();
      const v = [-L / 2, A, P / 2, L / 2, A, P / 2, L / 2, A + s.prisma, -P / 2, -L / 2, A, P / 2, L / 2, A + s.prisma, -P / 2, -L / 2, A + s.prisma * 0.3, -P / 2];
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, M.std({ color: '#7fb3c9', metalness: 0.5, roughness: 0.2, side: THREE.DoubleSide })));
    }
    return { obj: g, props: {} };
  },

  // Marco central: duas escadas rolantes subindo para -z até uma plataforma; torre com anéis e cúpula de vidro.
  shop_marco(ctx, s) {
    const g = new THREE.Group(); const H = s.altura ?? 6, comp = s.comprimento ?? 9; const T = s.topo ?? 0;
    const branco = M.std({ color: '#e8ecee', roughness: 0.5 });
    const inox = M.std({ color: '#c9d3d8', metalness: 0.8, roughness: 0.25 });
    const vidro = M.std({ color: '#8fdcf0', transparent: true, opacity: 0.35, metalness: 0.3, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const ang = Math.atan2(H, comp), Lr = Math.hypot(H, comp);
    for (const x of [-0.75, 0.75]) {
      const e = new THREE.Group(); e.position.set(x, H / 2, -comp / 2); e.rotation.x = ang; g.add(e);
      const deg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, Lr), M.std({ map: rep(texDegrau(), 1, Lr / 3), metalness: 0.4, roughness: 0.4 }));
      e.add(deg);
      for (const lx of [-0.62, 0.62]) {
        const lat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, Lr), vidro); lat.position.set(lx, 0.55, 0); e.add(lat);
        const cor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, Lr), M.std({ color: '#222831' })); cor.position.set(lx, 1.08, 0); e.add(cor);
        const saia = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, Lr), inox); saia.position.set(lx, -0.25, 0); e.add(saia);
      }
    }
    // base da escada e plataforma alta
    const base = sombra(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.35, 32), branco)); base.position.set(0, 0.17, 0.5); g.add(base);
    const plat = sombra(new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, 4), branco)); plat.position.set(0, H, -comp - 1.5); g.add(plat);
    // torre central com anéis e cúpula
    const tz = -comp - 3.5;
    const fuste = sombra(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, H + T + 8, 24), M.std({ color: '#dfe7ea', roughness: 0.4 })));
    fuste.position.set(0, (H + T + 8) / 2, tz); g.add(fuste);
    for (const [y, rr, c] of [[H + T + 1.2, 3.2, '#e9eef0'], [H + T + 3.4, 3.6, '#bfe8f2'], [H + T + 5.8, 3.0, '#e9eef0']]) {
      const an = sombra(new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.6, 40), M.std({ color: c, emissive: c === '#bfe8f2' ? '#6fd8ff' : '#000000', emissiveIntensity: 0.5 })));
      an.position.set(0, y, tz); g.add(an);
    }
    const capsula = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 2.0, 40, 1, true), vidro); capsula.position.set(0, H + T + 4.6, tz); g.add(capsula);
    const cupula = new THREE.Mesh(new THREE.SphereGeometry(3.1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      M.std({ color: '#7fe3f5', emissive: '#2fb6d8', emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.15, transparent: true, opacity: 0.85 }));
    cupula.position.set(0, H + T + 6.1, tz); g.add(cupula);
    // nervuras da cúpula
    for (let k = 0; k < 10; k++) {
      const nv = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.05, 6, 24, Math.PI / 2), inox);
      nv.position.set(0, H + T + 6.1, tz); nv.rotation.set(0, (k / 10) * Math.PI * 2, Math.PI / 2); nv.rotation.order = 'YXZ'; g.add(nv);
    }
    // luz da plataforma
    const pl = new THREE.PointLight('#bff4ff', 6 * ctx.multLuz, 12, 2); pl.position.set(0, H + T + 2, tz + 3); g.add(pl);
    return { obj: g, props: {} };
  },

  shop_canteiro(ctx, s) {
    const g = new THREE.Group(); const r = rng(s.seed ?? 4);
    const rx = s.rx ?? 1.6, rz = s.rz ?? 1.0, alt = s.altura ?? 0.45, e = s.borda ?? 0.28;
    const forma = new THREE.Shape(); forma.absellipse(0, 0, rx, rz, 0, Math.PI * 2);
    const furo = new THREE.Path(); furo.absellipse(0, 0, rx - e, rz - e, 0, Math.PI * 2, true); forma.holes.push(furo);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: alt, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 48 });
    geo.rotateX(-Math.PI / 2);
    const tp = rep(texPedra(), 0.6, 1.2); tp.rotation = Math.PI / 2;
    const borda = sombra(new THREE.Mesh(geo, M.std({ map: tp, roughness: 0.75 }))); g.add(borda);
    // terra/grama
    const sol = new THREE.Mesh(new THREE.CircleGeometry(1, 40), M.std({ color: s.grama ?? '#5d9a3a', roughness: 0.9 }));
    sol.scale.set(rx - e, rz - e, 1); sol.rotation.x = -Math.PI / 2; sol.position.y = alt - 0.06; g.add(sol);
    // moitas
    const folh = M.std({ color: '#2f7a2c', roughness: 0.85 });
    const nm = s.moitas ?? Math.round(rx * rz * 14);
    for (let i = 0; i < nm; i++) {
      const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.82;
      const ge = new THREE.IcosahedronGeometry(0.16 + r() * 0.16, 2); const p = ge.attributes.position;
      for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) * (0.8 + r() * 0.4), p.getY(j) * (0.7 + r() * 0.5), p.getZ(j) * (0.8 + r() * 0.4));
      ge.computeVertexNormals();
      const m = sombra(new THREE.Mesh(ge, r() < 0.5 ? folh : M.std({ color: '#3f9a35' })));
      m.position.set(Math.cos(a) * (rx - e) * k, alt + 0.15 + r() * 0.15, Math.sin(a) * (rz - e) * k); g.add(m);
    }
    // flores (instanciadas)
    const nf = s.flores ?? Math.round(rx * rz * 320);
    const fg = new THREE.IcosahedronGeometry(0.028, 1);
    const fl = new THREE.InstancedMesh(fg, M.std({ roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.08 }), nf);
    const cores = s.cores ?? ['#ff4f8b', '#e8234a', '#ffffff', '#ff8fc8', '#d63bd1', '#ff6f6f'];
    const mt = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < nf; i++) {
      const a = r() * Math.PI * 2, k = Math.sqrt(r()) * 0.9;
      mt.makeTranslation(Math.cos(a) * (rx - e) * k, alt + 0.3 + r() * 0.3, Math.sin(a) * (rz - e) * k);
      fl.setMatrixAt(i, mt); fl.setColorAt(i, col.set(cores[Math.floor(r() * cores.length)]));
    }
    g.add(fl);
    return { obj: g, props: {} };
  },

  shop_palmeira(ctx, s) {
    const g = new THREE.Group(); const r = rng(s.seed ?? 8);
    const A = s.altura ?? 8, cv = s.curva ?? [0.6, 0.2], nf = s.folhas ?? 16, F = (s.folha ?? 3.4) * 1.3;
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(cv[0] * Math.sin(t * Math.PI * 0.6) * t, t * A, cv[1] * t * t)); }
    const curva = new THREE.CatmullRomCurve3(pts);
    const tubo = new THREE.TubeGeometry(curva, 40, 1, 10, false);
    // afinar o tronco
    const p = tubo.attributes.position, nrm = tubo.attributes.normal; const raio0 = s.raio ?? 0.24;
    for (let i = 0; i < p.count; i++) {
      const seg = Math.floor(i / 11) / 40; const rr = raio0 * (1.3 - 0.5 * seg);
      const c = curva.getPoint(seg);
      p.setXYZ(i, c.x + nrm.getX(i) * rr * (1 - 0.4 * seg), c.y + nrm.getY(i) * rr * (1 - 0.4 * seg), c.z + nrm.getZ(i) * rr * (1 - 0.4 * seg));
    }
    tubo.computeVertexNormals();
    const tt = rep(texTronco(), 2, A / 1.5);
    g.add(sombra(new THREE.Mesh(tubo, M.std({ map: tt, roughness: 0.9 }))));
    const topo = curva.getPoint(1);
    const coroa = new THREE.Mesh(new THREE.SphereGeometry(raio0 * 1.3, 10, 8), M.std({ color: '#6b6a2e' })); coroa.position.copy(topo); g.add(coroa);
    // folhas: plano subdividido, dobrado em V e arqueado
    const tf = texFolha();
    const matF = M.std({ map: tf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.65, color: s.tom ?? '#ffffff' });
    for (let k = 0; k < nf; k++) {
      const camada = k % 3; // 0: alta, 1: média, 2: caída
      const comp = F * (0.75 + r() * 0.35) * (camada === 0 ? 0.85 : 1);
      const geo = new THREE.PlaneGeometry(comp * 0.5, comp, 4, 16); const q = geo.attributes.position;
      const ele = [0.7, 0.3, -0.05][camada] + (r() - 0.5) * 0.25; // elevação inicial (rad)
      const caida = 1.4 + r() * 0.6;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), t = (q.getY(i) + comp / 2) / comp; // 0 base .. 1 ponta
        const ang = ele - caida * t * t;
        // comprimento ao longo do arco
        let yy = 0, zz = 0; const passos = 12;
        for (let j = 0; j < passos; j++) { const tj = (j + 0.5) / passos * t; const aj = ele - caida * tj * tj; zz += Math.cos(aj) * comp * t / passos; yy += Math.sin(aj) * comp * t / passos; }
        const v = -Math.abs(x) * 0.7; // dobra em V
        q.setXYZ(i, x, yy + v, zz); void ang;
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, matF); m.castShadow = true;
      const hold = new THREE.Group(); hold.position.copy(topo);
      hold.rotation.y = (k / nf) * Math.PI * 2 + r() * 0.3; hold.rotation.z = (r() - 0.5) * 0.3;
      hold.add(m); g.add(hold);
    }
    return { obj: g, props: {} };
  },

  shop_sebe(ctx, s) {
    const [L, A, P] = s.tam ?? [4, 1.2, 1];
    const g = new THREE.Group(); const r = rng(s.seed ?? 3);
    const mat = M.std({ color: '#2f7d2d', roughness: 0.9, flatShading: true });
    for (let i = 0; i < Math.round(L * P * 3); i++) {
      const m = sombra(new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + r() * 0.25, 1), mat));
      m.position.set((r() - 0.5) * L, A * (0.4 + r() * 0.5), (r() - 0.5) * P); g.add(m);
    }
    return { obj: g, props: {} };
  },
};
