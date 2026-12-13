// Beco noturno "viela" (Claude, 29/11): refeito do zero a partir de referencias/beco-noturno/ref-01.png,
// sem usar pecas-beco.js (versão do Codex). Peças "viela_*", texturas próprias em canvas com relevo (bumpMap).
// viela_ceu, viela_piso, viela_muro, viela_janela, viela_porta, viela_cano, viela_braco, viela_sacada,
// viela_telhado, viela_torre, viela_chamine, viela_ponte, viela_lanterna, viela_placa, viela_cornija.
import * as THREE from 'three';
import { rng } from './util.js';
import { pbr } from './recursos.js';

const CACHE = new Map();
function tela(chave, w, h, desenhar) {
  if (!CACHE.has(chave)) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    desenhar(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    CACHE.set(chave, t);
  }
  return CACHE.get(chave);
}
const cor = (t) => { t.colorSpace = THREE.SRGBColorSpace; return t; };
const rep = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
const FERRO = () => std({ color: '#141712', roughness: 0.55, metalness: 0.6 });

// ---------------- texturas (cor + altura, mesma geometria) ----------------
function dupla(chave, w, h, desenhar) {
  // desenhar(gCor, gAlt, W, H) — desenha cor e altura juntos
  const cvC = document.createElement('canvas'), cvA = document.createElement('canvas');
  if (!CACHE.has(chave + ':c')) {
    cvC.width = cvA.width = w; cvC.height = cvA.height = h;
    desenhar(cvC.getContext('2d'), cvA.getContext('2d'), w, h);
    for (const [k, cv] of [[':c', cvC], [':a', cvA]]) {
      const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (k === ':c') t.colorSpace = THREE.SRGBColorSpace;
      CACHE.set(chave + k, t);
    }
  }
  return { map: CACHE.get(chave + ':c'), alt: CACHE.get(chave + ':a') };
}
function sarapintar(g, r, x, y, w, h, n, a, claro = 255) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a * r()})` : `rgba(${claro},${claro},${claro},${a * r() * 0.7})`;
    g.fillRect(x + r() * w, y + r() * h, 1 + r() * 3, 1 + r() * 2);
  }
}
// Tijolo: 1 textura = 2,4 m × 2,4 m (24 fiadas de 10 cm).
function texTijolo(seed, tons) {
  return dupla('tij' + seed + tons.join(), 1024, 1024, (g, a, W, H) => {
    const r = rng(seed); const F = 24, bh = H / F, bw = bh * 2.6, j = 4;
    g.fillStyle = '#2a221c'; g.fillRect(0, 0, W, H); a.fillStyle = '#202020'; a.fillRect(0, 0, W, H);
    for (let y = 0; y < F; y++) {
      const off = (y % 2) * bw / 2 + (r() - 0.5) * 6;
      for (let x = -bw; x < W + bw; x += bw) {
        const t = tons[Math.floor(r() * tons.length)];
        const px = x + off + j / 2, py = y * bh + j / 2, w = bw - j - r() * 3, h = bh - j - r() * 2;
        g.fillStyle = t; g.fillRect(px, py, w, h);
        const gr = g.createLinearGradient(px, py, px, py + h);
        gr.addColorStop(0, 'rgba(255,230,200,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)');
        g.fillStyle = gr; g.fillRect(px, py, w, h);
        sarapintar(g, r, px, py, w, h, 40, 0.35, 220);
        const v = 150 + r() * 90 | 0; // altura do tijolo (alguns gastos)
        a.fillStyle = `rgb(${v},${v},${v})`; a.fillRect(px, py, w, h);
        a.fillStyle = 'rgba(255,255,255,0.35)'; a.fillRect(px + 2, py + 2, w - 4, h - 5); // centro mais alto
        sarapintar(a, r, px, py, w, h, 50, 0.6);
        if (r() < 0.12) { a.fillStyle = 'rgba(0,0,0,0.6)'; a.fillRect(px + r() * w, py, 3 + r() * 10, h); } // lasca
      }
    }
  });
}
// Lajota de pedra irregular (calçamento) — 1 textura = 3 m.
function texCalcada(seed) {
  return dupla('calc' + seed, 1024, 1024, (g, a, W, H) => {
    const r = rng(seed); g.fillStyle = '#1a1712'; g.fillRect(0, 0, W, H); a.fillStyle = '#101010'; a.fillRect(0, 0, W, H);
    const tons = ['#7a6a52', '#6c5f4b', '#857358', '#5f5444', '#8c7a5c', '#716450', '#6a6656'];
    let y = 0;
    while (y < H) {
      const h = 50 + r() * 46; let x = -r() * 80;
      while (x < W) {
        const w = 60 + r() * 120;
        const px = x + 4, py = y + 4, pw = w - 8, ph = Math.min(h, H - y) - 8;
        g.fillStyle = tons[Math.floor(r() * tons.length)];
        g.beginPath(); g.roundRect(px, py, pw, ph, 6 + r() * 8); g.fill();
        sarapintar(g, r, px, py, pw, ph, 120, 0.3, 230);
        const v = 140 + r() * 80 | 0; a.fillStyle = `rgb(${v},${v},${v})`;
        a.beginPath(); a.roundRect(px, py, pw, ph, 8 + r() * 8); a.fill();
        a.fillStyle = 'rgba(255,255,255,0.25)'; a.beginPath(); a.roundRect(px + 6, py + 6, pw - 12, ph - 12, 10); a.fill();
        sarapintar(a, r, px, py, pw, ph, 140, 0.5);
        x += w;
      }
      y += h;
    }
  });
}
// Ardósia em escamas (telhados / torre) — 1 textura = 2 m.
function texArdosia(seed) {
  return dupla('ard' + seed, 512, 512, (g, a, W, H) => {
    const r = rng(seed); const F = 16, th = H / F, tw = th * 1.1;
    g.fillStyle = '#10140f'; g.fillRect(0, 0, W, H); a.fillStyle = '#000'; a.fillRect(0, 0, W, H);
    for (let y = F; y >= -1; y--) {
      const off = (y % 2) * tw / 2;
      for (let x = -tw; x < W + tw; x += tw) {
        const px = x + off, py = y * th;
        const v = 70 + r() * 50 | 0;
        g.fillStyle = `rgb(${v * 0.55 | 0},${v * 0.7 | 0},${v * 0.55 | 0})`;
        g.beginPath(); g.moveTo(px + 1, py - th * 0.2); g.lineTo(px + tw - 1, py - th * 0.2); g.lineTo(px + tw - 1, py + th * 0.6);
        g.quadraticCurveTo(px + tw / 2, py + th * 1.25, px + 1, py + th * 0.6); g.closePath(); g.fill();
        const gr = a.createLinearGradient(0, py - th * 0.2, 0, py + th);
        gr.addColorStop(0, '#303030'); gr.addColorStop(1, '#f0f0f0');
        a.fillStyle = gr; a.beginPath(); a.moveTo(px + 1, py - th * 0.2); a.lineTo(px + tw - 1, py - th * 0.2); a.lineTo(px + tw - 1, py + th * 0.6);
        a.quadraticCurveTo(px + tw / 2, py + th * 1.25, px + 1, py + th * 0.6); a.closePath(); a.fill();
      }
    }
  });
}
// Pedra lavrada (cantaria de portas, cornijas) — 1 textura = 1 m.
function texCantaria(seed) {
  return dupla('cant' + seed, 256, 256, (g, a, W, H) => {
    const r = rng(seed); g.fillStyle = '#6f6a5a'; g.fillRect(0, 0, W, H); a.fillStyle = '#c0c0c0'; a.fillRect(0, 0, W, H);
    sarapintar(g, r, 0, 0, W, H, 2500, 0.35, 220); sarapintar(a, r, 0, 0, W, H, 2500, 0.6);
    g.fillStyle = '#2a2720'; a.fillStyle = '#202020';
    for (let y = 0; y < H; y += 64) { g.fillRect(0, y, W, 3); a.fillRect(0, y, W, 3); }
  });
}
function texCeu(seed) {
  return cor(tela('ceu' + seed, 2048, 1024, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#132a12'); gr.addColorStop(0.25, '#173214'); gr.addColorStop(0.5, '#1b3c17'); gr.addColorStop(0.62, '#24501e'); gr.addColorStop(1, '#24501e');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const r = rng(seed);
    g.save(); g.filter = 'blur(14px)';
    for (let i = 0; i < 70; i++) { // fumaça/aurora verde em faixas tortas
      const x = r() * W, y = H * (0.1 + r() * 0.5);
      g.strokeStyle = `rgba(${60 + r() * 50 | 0},${150 + r() * 80 | 0},${50 + r() * 40 | 0},${0.08 + r() * 0.2})`;
      g.lineWidth = 8 + r() * 40; g.beginPath(); g.moveTo(x, y);
      g.bezierCurveTo(x + 80 + r() * 200, y - 60 - r() * 120, x + 200 + r() * 200, y + r() * 120, x + 300 + r() * 300, y - r() * 80); g.stroke();
    }
    g.restore();
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(200,255,200,${0.2 + r() * 0.5})`; g.fillRect(r() * W, r() * H * 0.5, 1, 1); }
  }));
}
function texVidro(seed, base, brilho) {
  return cor(tela('vid' + seed + base + brilho, 128, 256, (g, W, H) => {
    const r = rng(seed); const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, brilho); gr.addColorStop(0.55, base); gr.addColorStop(1, '#050805');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.08})`; g.fillRect(r() * W, 0, 4 + r() * 14, H); }
  }));
}

// s.pbr = "pbr:<id da biblioteca>" troca a textura desenhada pela baixada (Poly Haven CC0); s.esc_pbr = m por repetição.
function matSup(s, par, L, A, esc, relevo, extra = {}) {
  if (!s.pbr) return matTex(par, L, A, esc, relevo, extra);
  const e = s.esc_pbr ?? esc, k = s.normal ?? 1.5;
  return std({ ...pbr(String(s.pbr).replace(/^pbr:/, ''), [L / e, A / e]), normalScale: new THREE.Vector2(k, k), ...extra, roughness: 1 });
}
function matTex(par, L, A, esc, relevo, extra = {}) {
  return std({ map: rep(par.map, L / esc, A / esc), bumpMap: rep(par.alt, L / esc, A / esc), bumpScale: relevo, ...extra });
}

// ---------------- peças ----------------
export const PECAS_VIELA = {
  // Grupo: filhos[] em coordenadas locais; girar/mover o grupo leva tudo junto (ex.: fachada inteira em ângulo).
  viela_grupo(ctx, s) {
    const g = new THREE.Group();
    for (const f of s.filhos ?? []) ctx.criarObjeto(f, g);
    return { obj: g, props: {} };
  },

  viela_ceu(ctx, s) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s.raio ?? 120, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshBasicMaterial({ map: texCeu(s.seed ?? 3), side: THREE.BackSide, fog: false, depthWrite: false, color: s.tinta ?? '#ffffff' }));
    m.rotation.y = THREE.MathUtils.degToRad(s.giro ?? 0); m.renderOrder = -10;
    const g = new THREE.Group(); g.add(m); return { obj: g, props: {} };
  },

  viela_piso(ctx, s) {
    const L = s.largura ?? 10, P = s.profundidade ?? 40;
    const m = sombra(new THREE.Mesh(new THREE.PlaneGeometry(L, P), matSup(s, texCalcada(s.seed ?? 5), L, P, s.escala_tex ?? 3, s.relevo ?? 4,
      { roughness: s.aspereza ?? 0.45, metalness: 0.15 })), false, true);
    m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); return { obj: g, props: {} };
  },

  // Muro de tijolo maciço: tam [L (x), A (y), P (z)], base no chão (y=0) e centrado em x/z.
  viela_muro(ctx, s) {
    const [L, A, P] = s.tam ?? [4, 6, 0.5]; const esc = s.escala_tex ?? 2.4, rel = s.relevo ?? 4;
    const par = texTijolo(s.seed ?? 1, s.tons ?? ['#5a3424', '#66402c', '#4e2e20', '#704632', '#43281c', '#5e4232']);
    const tint = { color: s.cor ?? '#ffffff', roughness: s.aspereza ?? 0.75 };
    const mx = matSup(s, par, P, A, esc, rel, tint), mz = matSup(s, par, L, A, esc, rel, tint), my = matSup(s, par, L, P, esc, rel, tint);
    const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, A, P), [mx, mx, my, my, mz, mz]));
    m.position.y = A / 2; const g = new THREE.Group(); g.add(m); return { obj: g, props: {} };
  },

  // Faixa de pedra (cornija/friso/peitoril): tam [L,A,P].
  viela_cornija(ctx, s) {
    const [L, A, P] = s.tam ?? [4, 0.3, 0.4];
    const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, A, P), matTex(texCantaria(s.seed ?? 2), L, A, 1, s.relevo ?? 2, { color: s.cor ?? '#ffffff' })));
    const g = new THREE.Group(); g.add(m); return { obj: g, props: {} };
  },

  // Janela de guilhotina com caixilho e verga de pedra. Frente para +z local. Base no y=0.
  viela_janela(ctx, s) {
    const g = new THREE.Group(); const L = s.larg ?? 1, A = s.alt ?? 1.8; const [nc, nl] = s.divs ?? [2, 4];
    const vidro = new THREE.Mesh(new THREE.PlaneGeometry(L, A), std({
      map: texVidro(s.seed ?? 1, s.vidro ?? '#1c3a1c', s.reflexo ?? '#7dd67a'), emissive: s.luz ?? '#000000', emissiveIntensity: s.brilho ?? 0,
      roughness: 0.15, metalness: 0.3 }));
    vidro.position.set(0, A / 2, -0.06); g.add(vidro);
    const mol = std({ color: s.moldura ?? '#6b1d14', roughness: 0.6 }); const e = s.barra ?? 0.05;
    const add = (w, h, x, y) => { const b = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), mol)); b.position.set(x, y, -0.03); g.add(b); };
    add(L + 0.12, 0.08, 0, 0); add(L + 0.12, 0.08, 0, A); add(0.08, A, -L / 2, A / 2); add(0.08, A, L / 2, A / 2);
    for (let i = 1; i < nc; i++) add(e, A, -L / 2 + (L * i) / nc, A / 2);
    for (let i = 1; i < nl; i++) add(L, e, 0, (A * i) / nl);
    const cant = texCantaria(s.seed ?? 3);
    const verga = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.22, 0.16), matTex(cant, L + 0.4, 0.22, 1, 2)));
    verga.position.set(0, A + 0.15, 0.02); g.add(verga);
    const peit = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.1, 0.24), matTex(cant, L + 0.3, 0.1, 1, 2)));
    peit.position.set(0, -0.06, 0.06); g.add(peit);
    if (s.luz_ponto) { const pl = new THREE.PointLight(s.luz, s.luz_ponto, 4, 2); pl.position.set(0, A / 2, 0.6); g.add(pl); }
    return { obj: g, props: {} };
  },

  // Porta em arco com cantaria, recesso escuro e porta de tábuas. Frente +z. Base y=0.
  viela_porta(ctx, s) {
    const g = new THREE.Group(); const L = s.larg ?? 1.3, A = s.alt ?? 2.6, R = L / 2, h = A - R, pr = s.recuo ?? 0.5;
    const cant = texCantaria(s.seed ?? 4); const mc = matTex(cant, 1, 1, 1, 2, { color: s.cor_pedra ?? '#ffffff' });
    // fundo + porta
    const madeira = std({ color: s.madeira ?? '#1e130c', roughness: 0.85 });
    const fundo = new THREE.Mesh(new THREE.PlaneGeometry(L, A), madeira); fundo.position.set(0, A / 2, -pr); g.add(fundo);
    const neg = std({ color: '#070605', roughness: 1 });
    for (const sx of [-1, 1]) { // laterais do recesso
      const lado = new THREE.Mesh(new THREE.PlaneGeometry(pr, h), neg); lado.rotation.y = -sx * Math.PI / 2; lado.position.set(sx * L / 2, h / 2, -pr / 2); g.add(lado);
      const omb = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.22), mc)); omb.position.set(sx * (L / 2 + 0.14), h / 2, 0.02); g.add(omb);
    }
    const abob = new THREE.Mesh(new THREE.CylinderGeometry(R, R, pr, 24, 1, true, -Math.PI / 2, Math.PI), neg);
    abob.material = neg.clone(); abob.material.side = THREE.BackSide;
    abob.rotation.x = Math.PI / 2; abob.position.set(0, h, -pr / 2); g.add(abob);
    const arco = sombra(new THREE.Mesh(new THREE.TorusGeometry(R + 0.14, 0.15, 6, 24, Math.PI), mc)); arco.position.set(0, h, 0.02); g.add(arco);
    const chave = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.26), mc)); chave.position.set(0, A + 0.12, 0.04); g.add(chave);
    for (let i = 0; i < 5; i++) { // tábuas
      const t = new THREE.Mesh(new THREE.BoxGeometry(L / 5 - 0.02, h, 0.03), std({ color: i % 2 ? '#24170e' : '#1b1109', roughness: 0.9 }));
      t.position.set(-L / 2 + L / 10 + (i * L) / 5, h / 2, -pr + 0.02); g.add(t);
    }
    return { obj: g, props: {} };
  },

  viela_cano(ctx, s) {
    const g = new THREE.Group(); const A = s.altura ?? 8, r = s.raio ?? 0.07; const f = FERRO();
    const c = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r, r, A, 12), f)); c.position.y = A / 2; g.add(c);
    for (let y = 0.6; y < A; y += s.passo ?? 1.6) {
      const b = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.1, 12), f)); b.position.y = y; g.add(b);
      const pr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.18), f); pr.position.set(0, y, -0.1); g.add(pr);
    }
    const boca = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.6, r, 0.25, 12), f); boca.position.y = A + 0.1; g.add(boca);
    return { obj: g, props: {} };
  },

  // Braço de ferro com lampião pendurado: sai da parede para +x local, comprimento c.
  viela_braco(ctx, s) {
    const g = new THREE.Group(); const C = s.comprimento ?? 1.6; const f = FERRO();
    const barra = sombra(new THREE.Mesh(new THREE.BoxGeometry(C, 0.05, 0.05), f)); barra.position.set(C / 2, 0, 0); g.add(barra);
    const diag = sombra(new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(C * 0.6, 0.6), 0.035, 0.035), f));
    diag.position.set(C * 0.3, -0.3, 0); diag.rotation.z = Math.atan2(0.6, C * 0.6); g.add(diag);
    for (let i = 0; i < 3; i++) { // volutas
      const v = new THREE.Mesh(new THREE.TorusGeometry(0.1 + i * 0.03, 0.014, 6, 16, Math.PI * 1.6), f);
      v.position.set(0.2 + i * C * 0.22, -0.13, 0); v.rotation.z = i * 0.9; g.add(v);
    }
    const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), f); fio.position.set(C - 0.08, -0.15, 0); g.add(fio);
    const cupula = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#151511', roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })));
    cupula.scale.y = 0.45; cupula.position.set(C - 0.08, -0.35, 0); g.add(cupula);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: s.cor_luz ?? '#ffb766' }));
    luz.position.set(C - 0.08, -0.4, 0); if (s.acesa !== false) g.add(luz);
    return { obj: g, props: {} };
  },

  // Sacada: laje + gradil. Frente para +z, largura larg, profundidade prof. Base da laje em y=0.
  viela_sacada(ctx, s) {
    const g = new THREE.Group(); const L = s.larg ?? 1.6, P = s.prof ?? 0.6, A = s.alt ?? 0.95; const f = FERRO();
    const cant = texCantaria(s.seed ?? 6);
    const laje = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, 0.14, P), matTex(cant, L, P, 1, 2))); laje.position.set(0, 0.07, P / 2); g.add(laje);
    for (const sx of [-1, 1]) { // mãos-francesas
      const mf = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, P * 0.8), matTex(cant, 1, 1, 1, 2))); mf.position.set(sx * (L / 2 - 0.15), -0.2, P * 0.4); g.add(mf);
    }
    const topo = (w, x, z, rot) => { const t = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.04), f)); t.position.set(x, A, z); t.rotation.y = rot; g.add(t); };
    topo(L, 0, P - 0.03, 0); topo(P, -L / 2 + 0.03, P / 2, Math.PI / 2); topo(P, L / 2 - 0.03, P / 2, Math.PI / 2);
    const barra = (x, z) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, A, 5), f); b.position.set(x, A / 2 + 0.07, z); b.castShadow = true; g.add(b); };
    for (let x = -L / 2 + 0.03; x <= L / 2; x += 0.1) barra(x, P - 0.03);
    for (let z = 0.05; z < P; z += 0.1) { barra(-L / 2 + 0.03, z); barra(L / 2 - 0.03, z); }
    for (let i = 0; i < Math.floor(L / 0.3); i++) { // arabescos
      const v = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 5, 14), f); v.position.set(-L / 2 + 0.18 + i * 0.3, A * 0.55, P - 0.03); g.add(v);
    }
    return { obj: g, props: {} };
  },

  // Telhado de duas águas: larg (vão em x), alt (cumeeira), prof (comprimento em z). Base y=0.
  viela_telhado(ctx, s) {
    const g = new THREE.Group(); const L = s.larg ?? 5, A = s.alt ?? 3, P = s.prof ?? 6, b = s.beiral ?? 0.3;
    const sh = new THREE.Shape(); sh.moveTo(-L / 2 - b, -b * A / L); sh.lineTo(0, A); sh.lineTo(L / 2 + b, -b * A / L); sh.lineTo(-L / 2 - b, -b * A / L);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: P, bevelEnabled: false }); geo.translate(0, 0, -P / 2);
    const ard = texArdosia(s.seed ?? 7);
    const mt = std({ map: rep(ard.map, 0.5, 0.5), bumpMap: rep(ard.alt, 0.5, 0.5), bumpScale: s.relevo ?? 4, color: s.cor ?? '#ffffff', roughness: 0.5 });
    const m = sombra(new THREE.Mesh(geo, mt)); g.add(m);
    if (s.oitao) { // empena de tijolo (fachada triangular) na frente
      const par = texTijolo(s.seed_tijolo ?? 11, s.tons ?? ['#4a4a3a', '#55533f', '#3d3d30', '#5c5a44']);
      const sh2 = new THREE.Shape(); sh2.moveTo(-L / 2, 0); sh2.lineTo(0, A - 0.15); sh2.lineTo(L / 2, 0); sh2.lineTo(-L / 2, 0);
      const g2 = new THREE.ExtrudeGeometry(sh2, { depth: 0.3, bevelEnabled: false });
      const mt2 = std({ map: rep(par.map, 1 / 2.4, 1 / 2.4), bumpMap: rep(par.alt, 1 / 2.4, 1 / 2.4), bumpScale: 4, color: s.cor_oitao ?? '#ffffff' });
      const e = sombra(new THREE.Mesh(g2, mt2)); e.position.z = P / 2 - 0.4; g.add(e);
    }
    return { obj: g, props: {} };
  },

  // Coruchéu/torre pontuda: base quadrada (lado), altura do corpo e da agulha.
  viela_torre(ctx, s) {
    const g = new THREE.Group(); const L = s.lado ?? 2, C = s.corpo ?? 2, A = s.agulha ?? 5;
    if (C > 0) {
      const par = texTijolo(s.seed ?? 12, s.tons ?? ['#4a4a3a', '#55533f', '#3d3d30', '#5c5a44']);
      const b = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, C, L), matTex(par, L, C, 2.4, 4, { color: s.cor_corpo ?? '#ffffff' }))); b.position.y = C / 2; g.add(b);
    }
    const ard = texArdosia(s.seed ?? 13);
    const cone = sombra(new THREE.Mesh(new THREE.ConeGeometry(L * 0.78, A, 4, 6), std({
      map: rep(ard.map, 2, A / 2), bumpMap: rep(ard.alt, 2, A / 2), bumpScale: s.relevo ?? 4, color: s.cor ?? '#ffffff', roughness: 0.45, metalness: 0.1 })));
    cone.rotation.y = Math.PI / 4; cone.position.y = C + A / 2; g.add(cone);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.8, 6), FERRO()); pin.position.y = C + A + 0.3; g.add(pin);
    if (s.trapeira) { // janelinha de mansarda na face +z
      const t = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), std({ color: '#2a2f22' }))); t.position.set(0, C + A * 0.22, L * 0.45); g.add(t);
      const tc = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.5, 4), std({ color: '#2a3a26' })); tc.rotation.y = Math.PI / 4; tc.position.set(0, C + A * 0.22 + 0.55, L * 0.45); g.add(tc);
    }
    return { obj: g, props: {} };
  },

  viela_chamine(ctx, s) {
    const g = new THREE.Group(); const [L, A, P] = s.tam ?? [0.9, 2.2, 0.6];
    const par = texTijolo(s.seed ?? 14, s.tons ?? ['#5a3324', '#6b3c2a', '#4c2a1e']);
    const b = sombra(new THREE.Mesh(new THREE.BoxGeometry(L, A, P), matTex(par, L, A, 2.4, 4))); b.position.y = A / 2; g.add(b);
    const cap = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.16, 0.14, P + 0.16), matTex(texCantaria(3), 1, 1, 1, 2))); cap.position.y = A + 0.07; g.add(cap);
    for (const sx of [-1, 1]) {
      const p = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.45, 10), std({ color: '#8a5a3a' }))); p.position.set(sx * L * 0.24, A + 0.36, 0); g.add(p);
    }
    return { obj: g, props: {} };
  },

  // Ponte/passadiço sobre o beco com arco embaixo: vão (x), altura do arco, espessura em z.
  viela_ponte(ctx, s) {
    const g = new THREE.Group(); const V = s.vao ?? 4, H = s.altura ?? 3.2, T = s.topo ?? 1.4, P = s.prof ?? 1.2;
    const sh = new THREE.Shape(); sh.moveTo(-V / 2 - 0.4, 0); sh.lineTo(-V / 2 - 0.4, H + T); sh.lineTo(V / 2 + 0.4, H + T); sh.lineTo(V / 2 + 0.4, 0);
    sh.lineTo(V / 2, 0); sh.lineTo(V / 2, H - V * 0.3); sh.quadraticCurveTo(0, H + V * 0.15, -V / 2, H - V * 0.3); sh.lineTo(-V / 2, 0); sh.lineTo(-V / 2 - 0.4, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: P, bevelEnabled: false, curveSegments: 16 }); geo.translate(0, 0, -P / 2);
    const par = texTijolo(s.seed ?? 15, s.tons ?? ['#4a4a3a', '#55533f', '#3d3d30', '#5c5a44']);
    const m = sombra(new THREE.Mesh(geo, std({ map: rep(par.map, 1 / 2.4, 1 / 2.4), bumpMap: rep(par.alt, 1 / 2.4, 1 / 2.4), bumpScale: 4, color: s.cor ?? '#ffffff' })));
    g.add(m);
    const f = FERRO(); // gradil em cima
    for (let x = -V / 2 - 0.3; x <= V / 2 + 0.3; x += 0.12) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 5), f); b.position.set(x, H + T + 0.4, P / 2 - 0.05); g.add(b);
    }
    const tr = new THREE.Mesh(new THREE.BoxGeometry(V + 0.8, 0.05, 0.05), f); tr.position.set(0, H + T + 0.8, P / 2 - 0.05); g.add(tr);
    return { obj: g, props: {} };
  },

  // Lanterna pendurada (caixa de vidro com luz). Gancho no topo (y=0), corpo para baixo.
  viela_lanterna(ctx, s) {
    const g = new THREE.Group(); const k = s.tam ?? 0.3; const f = FERRO();
    const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 5), f); fio.position.y = -0.15; g.add(fio);
    const vid = new THREE.Mesh(new THREE.BoxGeometry(k * 0.7, k, k * 0.7), new THREE.MeshBasicMaterial({ color: s.cor ?? '#ff9a4a' })); vid.position.y = -0.3 - k / 2; g.add(vid);
    const tampa = new THREE.Mesh(new THREE.ConeGeometry(k * 0.62, k * 0.4, 4), f); tampa.rotation.y = Math.PI / 4; tampa.position.y = -0.3 + k * 0.1; g.add(tampa);
    const fundo = new THREE.Mesh(new THREE.BoxGeometry(k * 0.8, 0.04, k * 0.8), f); fundo.position.y = -0.3 - k; g.add(fundo);
    if (s.luz_ponto) { const pl = new THREE.PointLight(s.cor ?? '#ff9a4a', s.luz_ponto, s.distancia ?? 5, 2); pl.position.y = -0.3 - k / 2; g.add(pl); }
    return { obj: g, props: {} };
  },

  // Placa de loja pendurada num braço (sai para +x local).
  viela_placa(ctx, s) {
    const g = new THREE.Group(); const f = FERRO(); const C = s.comprimento ?? 0.9, R = s.raio ?? 0.45;
    const b = sombra(new THREE.Mesh(new THREE.BoxGeometry(C, 0.05, 0.05), f)); b.position.x = C / 2; g.add(b);
    const disco = sombra(new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 28), std({ color: s.cor ?? '#1d5a2a', roughness: 0.45, metalness: 0.3, emissive: s.cor ?? '#1d5a2a', emissiveIntensity: s.brilho ?? 0.15 })));
    disco.rotation.x = Math.PI / 2; disco.rotation.z = Math.PI / 2; disco.position.set(C * 0.6, -R - 0.1, 0); g.add(disco);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 28), std({ color: '#b08a3a', metalness: 0.7, roughness: 0.35 }));
    aro.rotation.y = Math.PI / 2; aro.position.copy(disco.position); g.add(aro);
    return { obj: g, props: {} };
  },
};
