// Peças do teste "corredor bodycam" (Claude, 27/11/2026), estudo a partir de um clipe Three.js visto no X.
// Registradas em OBJETOS no fim de objetos.js (só acréscimo). Tudo desenho próprio por código, sem marca real.
// cidade (fachadas noturnas em 2 camadas) · refri (máquina de refrigerante iluminada) · rack (servidores com LEDs)
// · entulho (papéis, latas, tábuas, caliça, poças) · pendente (lâmpada com cúpula que balança). Determinístico (função de t).
import * as THREE from 'three';
import { material } from './materiais.js';
import { ruido, rng, clamp } from './util.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function malha(geo, mat, x, y, z, pai, sombra = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m; }
function tela(w, h, desenhar) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenhar(cv.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}

/** Fachadas de prédios com janelas acesas, numa camada (canvas). fundo=true desenha o céu. */
function desenharCidade(c, W, H, r, fundo, dens) {
  if (fundo) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#050b18'); g.addColorStop(0.55, '#0e1f3d'); g.addColorStop(1, '#22406e');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else c.clearRect(0, 0, W, H);
  let x = -20;
  while (x < W) {
    const bw = (fundo ? 30 : 70) + r() * (fundo ? 70 : 150), topo = H * (fundo ? 0.12 + r() * 0.35 : 0.0 + r() * 0.3);
    const tom = fundo ? 18 + r() * 14 : 26 + r() * 20;
    c.fillStyle = `rgb(${tom * 0.7},${tom * 0.85},${tom * 1.25})`; c.fillRect(x, topo, bw, H - topo);
    const jw = fundo ? 4 : 7 + r() * 4, jh = fundo ? 5 : 9 + r() * 4, gx = jw * (1.5 + r() * 0.7), gy = jh * 1.9;
    const base = (0.08 + r() * 0.2) * dens, quente = r() < 0.3;
    c.fillStyle = `rgba(120,150,200,0.10)`; c.fillRect(x, topo, 3, H - topo);            // aresta iluminada
    for (let yy = topo + gy * 0.6; yy < H - jh; yy += gy) {
      const andar = r() < 0.22 ? 0.75 : base;                                            // andares inteiros acesos
      for (let xx = x + gx * 0.5; xx < x + bw - jw; xx += gx) {
        if (r() > andar) { c.fillStyle = 'rgba(25,38,60,0.35)'; c.fillRect(xx, yy, jw, jh); continue; }
        const k = 0.6 + r() * 0.4, q = quente && r() < 0.7;
        c.fillStyle = q ? `rgba(255,${215 * k | 0},${150 * k | 0},${k})` : `rgba(${190 * k | 0},${215 * k | 0},250,${k})`;
        c.fillRect(xx, yy, jw, jh);
      }
    }
    if (!fundo && r() < 0.35) { c.fillStyle = '#ff3b3b'; c.fillRect(x + bw / 2 - 2, topo - 4, 4, 4); }   // luz de topo
    x += bw + (fundo ? 2 : 6 + r() * 30);
  }
  // névoa de poluição embaixo (luz da rua)
  const nv = c.createLinearGradient(0, H * 0.55, 0, H); nv.addColorStop(0, 'rgba(60,90,140,0)'); nv.addColorStop(1, fundo ? 'rgba(70,100,150,0.55)' : 'rgba(40,60,95,0.45)');
  c.fillStyle = nv; c.fillRect(0, H * 0.55, W, H * 0.45);
}

/** Frente da máquina: faixa da marca, prateleiras de latas, painel lateral. Marca inventada ("NOTURNA"). */
function desenharRefri(c, W, H, seed) {
  const r = rng(seed);
  c.fillStyle = '#0b0d10'; c.fillRect(0, 0, W, H);
  // faixa do topo
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#7a0f14'); g.addColorStop(1, '#c11d22');
  c.fillStyle = g; c.fillRect(0, 0, W, H * 0.12);
  c.fillStyle = '#ffe9b0'; c.font = `900 ${H * 0.07 | 0}px Arial Black, Arial, sans-serif`; c.textBaseline = 'middle';
  c.fillText('NOTURNA', W * 0.05, H * 0.06); c.font = `italic 700 ${H * 0.03 | 0}px Arial, sans-serif`; c.fillStyle = '#ffcf5a'; c.fillText('cola gelada', W * 0.62, H * 0.075);
  // vitrine
  const vx = W * 0.05, vy = H * 0.15, vw = W * 0.64, vh = H * 0.62;
  const lg = c.createLinearGradient(0, vy, 0, vy + vh); lg.addColorStop(0, '#8fb8cc'); lg.addColorStop(1, '#4c7488');
  c.fillStyle = lg; c.fillRect(vx, vy, vw, vh);
  const cores = [['#c11d22', '#f2f2f2'], ['#14213d', '#fca311'], ['#2b9348', '#e9f5db'], ['#f2c14e', '#1d1d1d'], ['#5a189a', '#e0aaff'], ['#e5e5e5', '#d62828']];
  for (let fil = 0; fil < 5; fil++) {
    const py = vy + vh * (fil + 1) / 5.2;
    c.fillStyle = '#c9d6df'; c.fillRect(vx, py, vw, H * 0.008);
    for (let k = 0; k < 6; k++) {
      const [a, b] = cores[(fil * 2 + k + (r() * 2 | 0)) % cores.length], lx = vx + vw * (0.06 + k * 0.155), lw = vw * 0.11, lh = vh * 0.13;
      c.fillStyle = a; c.fillRect(lx, py - lh, lw, lh);
      c.fillStyle = b; c.fillRect(lx, py - lh * 0.62, lw, lh * 0.18);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(lx + lw * 0.12, py - lh, lw * 0.12, lh);
    }
  }
  // painel lateral: visor verde, moedeiro, botões
  c.fillStyle = '#16191d'; c.fillRect(W * 0.73, H * 0.15, W * 0.22, H * 0.62);
  c.fillStyle = '#0a2a12'; c.fillRect(W * 0.76, H * 0.22, W * 0.16, H * 0.04);
  c.fillStyle = '#5dff8a'; c.font = `700 ${H * 0.025 | 0}px Consolas, monospace`; c.fillText('R$ 4,50', W * 0.77, H * 0.24);
  for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#c9ced4' : '#aab0b6'; c.fillRect(W * 0.77, H * (0.3 + k * 0.05), W * 0.14, H * 0.03); }
  c.fillStyle = '#000'; c.fillRect(W * 0.82, H * 0.62, W * 0.03, H * 0.06);
  // boca de saída
  c.fillStyle = '#c11d22'; c.fillRect(W * 0.05, H * 0.8, W * 0.64, H * 0.05);
  c.fillStyle = '#fff'; c.font = `900 ${H * 0.035 | 0}px Arial Black, Arial, sans-serif`; c.fillText('EMPURRE', W * 0.1, H * 0.826);
  c.fillStyle = '#050607'; c.fillRect(W * 0.05, H * 0.86, W * 0.64, H * 0.1);
  // sujeira e arranhões
  for (let k = 0; k < 400; k++) { c.fillStyle = `rgba(0,0,0,${r() * 0.12})`; c.fillRect(r() * W, r() * H, 2 + r() * 14, 1 + r() * 4); }
}

export const PECAS_HALL = {
  /** Cidade noturna vista da janela: 2 planos (fundo com céu, frente com prédios próximos) → paralaxe real ao andar.
   *  s.largura, s.altura, s.separacao (m entre camadas), s.densidade (janelas acesas), s.brilho, s.seed. Sem luz própria. */
  cidade(ctx, s) {
    const g = new THREE.Group(), W = s.largura ?? 60, H = s.altura ?? 30, sep = s.separacao ?? 18, r = rng(s.seed ?? 7), dens = s.densidade ?? 1;
    const brilho = s.brilho ?? 1;
    const fundo = tela(4096, 2048, (c, w, h) => desenharCidade(c, w, h, r, true, dens));
    const frente = tela(4096, 2048, (c, w, h) => desenharCidade(c, w, h, r, false, dens));
    const rep = s.repetir ?? 1; for (const t of [fundo, frente]) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = rep; }
    const mf = new THREE.MeshBasicMaterial({ map: fundo, fog: false, color: new THREE.Color(brilho, brilho, brilho) });
    const mn = new THREE.MeshBasicMaterial({ map: frente, fog: false, transparent: true, color: new THREE.Color(brilho, brilho, brilho) });
    malha(new THREE.PlaneGeometry(W * 1.6, H * 1.6), mf, 0, H * 0.3, -sep, g, false).receiveShadow = false;
    malha(new THREE.PlaneGeometry(W, H), mn, 0, H * 0.2, 0, g, false).receiveShadow = false;
    return { obj: g, props: {} };
  },

  /** Máquina de refrigerante com vitrine iluminada. s.cor (corpo), s.intensidade, s.seed. props: luz, pisca. */
  refri(ctx, s) {
    const g = new THREE.Group(), w = 0.95, h = 1.85, d = 0.78;
    malha(box(w, h, d), material({ cor: s.cor ?? '#5c0b10', rough: 0.45, metal: 0.5 }), 0, h / 2, 0, g);
    const tx = tela(512, 1024, (c, W, H) => desenharRefri(c, W, H, s.seed ?? 3));
    const fm = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1, roughness: 0.25, metalness: 0.1, color: new THREE.Color(0.55, 0.55, 0.55) });
    malha(new THREE.PlaneGeometry(w * 0.94, h * 0.94), fm, 0, h / 2, d / 2 + 0.003, g, false);
    const L = new THREE.PointLight(s.luz_cor ?? '#bfe6ff', 0, s.distancia ?? 5, 2); L.position.set(0, h * 0.62, d / 2 + 0.45); g.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.003; }
    const I = (s.intensidade ?? 3) * ctx.multLuz; let luz = s.ligada ?? 1, pisca = 0;
    return { obj: g, luz: L, props: { luz: (v) => (luz = v), pisca: (v) => (pisca = v) },
      tick: (t) => { const f = pisca > 0 ? clamp(1 - pisca * (ruido(t * 18, 4) > 0.15 ? 1 : 0.1)) : 1; L.intensity = I * luz * f; fm.emissiveIntensity = (s.brilho ?? 0.5) * luz * f; } };
  },

  /** Armário de servidores: porta perfurada, colunas de LEDs que piscam (InstancedMesh). s.seed, s.leds (por coluna). */
  rack(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.62, h = s.altura ?? 2.0, d = 0.95, r = rng(s.seed ?? 5);
    const corpo = material({ cor: '#1a1d21', rough: 0.5, metal: 0.7 });
    malha(box(w, h, d), corpo, 0, h / 2, 0, g);
    const grade = tela(256, 1024, (c, W, H) => {
      c.fillStyle = '#22262b'; c.fillRect(0, 0, W, H);
      for (let y = 18; y < H - 18; y += 7) for (let x = 14 + ((y / 7) % 2) * 3; x < W - 14; x += 7) { c.fillStyle = '#07080a'; c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }
      c.fillStyle = '#3a3f45'; c.fillRect(0, 0, W, 10); c.fillRect(0, H - 10, W, 10); c.fillRect(W - 26, H * 0.45, 12, 70);
    });
    malha(new THREE.PlaneGeometry(w * 0.96, h * 0.97), new THREE.MeshStandardMaterial({ map: grade, roughness: 0.5, metalness: 0.6 }), 0, h / 2, d / 2 + 0.003, g, false);
    const cols = s.colunas ?? 3, porCol = s.leds ?? 26, n = cols * porCol;
    const leds = new THREE.InstancedMesh(box(0.012, 0.008, 0.004), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    const m4 = new THREE.Matrix4(), info = [];
    for (let i = 0; i < n; i++) {
      const col = i % cols, lin = (i / cols) | 0, x = -w * 0.3 + col * 0.05, y = h * 0.1 + lin * (h * 0.8 / porCol);
      m4.makeTranslation(x, y, d / 2 + 0.008); leds.setMatrixAt(i, m4);
      const tipo = r(); info.push({ cor: new THREE.Color(tipo < 0.65 ? '#2bff6a' : tipo < 0.9 ? '#ffb020' : '#ff3030'), taxa: 2 + r() * 9, fase: r() * 10, fixo: r() < 0.35 });
    }
    g.add(leds); const tmp = new THREE.Color(); let luz = 1; // luz: 0 apaga o rack (03/12, opcional)
    const tick = (t) => {
      for (let i = 0; i < n; i++) { const L = info[i]; const on = L.fixo ? 1 : (ruido(t * L.taxa + L.fase, i) > -0.1 ? 1 : 0.08); leds.setColorAt(i, tmp.copy(L.cor).multiplyScalar(on * luz * (s.brilho ?? 1.6))); }
      leds.instanceColor.needsUpdate = true;
    };
    tick(0);
    return { obj: g, props: { luz: (v) => (luz = v) }, tick };
  },

  /** Entulho espalhado numa área [w, d] centrada na pos: papéis, latas deitadas, tábuas, caliça e poças.
   *  s.n (total), s.seed, s.pocas (quantas), s.evitar [[x0,z0,x1,z1]] (faixas livres em coordenada local). */
  entulho(ctx, s) {
    const g = new THREE.Group(), [AW, AD] = s.area ?? [3, 10], r = rng(s.seed ?? 11), N = s.n ?? 120, ev = s.evitar ?? [];
    const livre = (x, z) => !ev.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
    const ponto = () => { for (let k = 0; k < 20; k++) { const x = (r() - 0.5) * AW, z = (r() - 0.5) * AD; if (livre(x, z)) return [x, z]; } return [(r() - 0.5) * AW, (r() - 0.5) * AD]; };
    const tipos = [
      { geo: new THREE.PlaneGeometry(0.21, 0.29), mat: material({ cor: '#6e695f', rough: 0.95, lados: 'dois' }), p: 0.3, deitado: 'papel' },
      { geo: new THREE.CylinderGeometry(0.033, 0.033, 0.12, 10), mat: material({ cor: '#8a1c1c', rough: 0.3, metal: 0.8 }), p: 0.12, deitado: 'lata' },
      { geo: new THREE.CylinderGeometry(0.033, 0.033, 0.12, 10), mat: material({ cor: '#c9a227', rough: 0.3, metal: 0.8 }), p: 0.06, deitado: 'lata' },
      { geo: box(0.9, 0.025, 0.11), mat: material({ tex: 'madeira', cor: '#5a4632' }), p: 0.1, deitado: 'tabua' },
      { geo: new THREE.DodecahedronGeometry(0.07, 0), mat: material({ cor: '#6e6a63', rough: 1 }), p: 0.42, deitado: 'calica' },
    ];
    const soma = tipos.reduce((a, b) => a + b.p, 0), cont = tipos.map(() => []);
    for (let i = 0; i < N; i++) { let v = r() * soma, k = 0; while (v > tipos[k].p) { v -= tipos[k].p; k++; } cont[k].push(i); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    tipos.forEach((T, k) => {
      if (!cont[k].length) return;
      const im = new THREE.InstancedMesh(T.geo, T.mat, cont[k].length); im.castShadow = true; im.receiveShadow = true;
      cont[k].forEach((_, j) => {
        const [x, z] = ponto(); const giro = r() * Math.PI * 2;
        if (T.deitado === 'papel') { e.set(-Math.PI / 2 + (r() - 0.5) * 0.15, 0, giro); p.set(x, 0.003 + r() * 0.004, z); sc.setScalar(0.7 + r() * 0.6); }
        else if (T.deitado === 'lata') { e.set(0, giro, Math.PI / 2); p.set(x, 0.033, z); sc.setScalar(1); }
        else if (T.deitado === 'tabua') { e.set(0, giro, (r() - 0.5) * 0.1); p.set(x, 0.013 + r() * 0.03, z); sc.set(0.5 + r() * 1.2, 1, 1); }
        else { e.set(r() * 3, r() * 3, r() * 3); const t = 0.4 + r() * 1.4; p.set(x, 0.03 * t, z); sc.set(t, t * 0.6, t); }
        q.setFromEuler(e); m4.compose(p, q, sc); im.setMatrixAt(j, m4);
      });
      g.add(im);
    });
    const poca = material({ cor: '#06080b', rough: 0.04, metal: 0.55, transparente: true, opacidade: 0.82 });
    for (let k = 0; k < (s.pocas ?? 4); k++) {
      const [x, z] = ponto(), m = malha(new THREE.CircleGeometry(1, 24), poca, x, 0.002, z, g, false);
      m.rotation.x = -Math.PI / 2; m.scale.set(0.3 + r() * 0.9, 0.2 + r() * 0.6, 1); m.rotation.z = r() * 3;
    }
    return { obj: g, props: {} };
  },

  /** Lâmpada pendente com cúpula de metal (balança devagar). s.fio, s.cor, s.intensidade, s.distancia, s.sombra, s.balanco (graus).
   *  props: luz, pisca. */
  pendente(ctx, s) {
    const g = new THREE.Group(), piv = new THREE.Group(), fio = s.fio ?? 0.7; g.add(piv);
    malha(new THREE.CylinderGeometry(0.005, 0.005, fio, 6), material({ cor: '#0d0d0d' }), 0, -fio / 2, 0, piv, false);
    const cup = malha(new THREE.ConeGeometry(0.22, 0.14, 24, 1, true), material({ cor: '#3b3f3a', rough: 0.5, metal: 0.6, lados: 'dois' }), 0, -fio - 0.04, 0, piv, true);
    cup.castShadow = false;
    const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(s.cor ?? '#ffd59a'), toneMapped: false });
    malha(new THREE.SphereGeometry(0.05, 16, 10), bm, 0, -fio - 0.1, 0, piv, false);
    const L = new THREE.PointLight(s.cor ?? '#ffcf8f', 0, s.distancia ?? 8, 2); L.position.y = -fio - 0.14; piv.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.003; L.shadow.camera.near = 0.05; }
    const I = (s.intensidade ?? 5) * ctx.multLuz, bal = (s.balanco ?? 2) * Math.PI / 180; let luz = s.luz ?? 1, pisca = 0;
    return { obj: g, luz: L, props: { luz: (v) => (luz = v), pisca: (v) => (pisca = v) },
      tick: (t) => {
        piv.rotation.z = bal * Math.sin(t * 1.1 + (s.seed ?? 0)); piv.rotation.x = bal * 0.5 * Math.sin(t * 0.83 + 1.3);
        const f = pisca > 0 ? clamp(1 - pisca * (ruido(t * 24, 2) > 0.1 ? 1 : 0.12)) : 1; L.intensity = I * luz * f; bm.color.set(s.cor ?? '#ffd59a').multiplyScalar(2.2 * luz * f);
      } };
  },
};
