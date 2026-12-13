// Vila de Natal em diorama, noite de neve (Claude, 03/12/2026): bloco de terra coberto de neve (corte frontal com camadas
// de neve e terra congelada; corte lateral +x mostra o lago congelado por dentro, com peixes nadando), chalé de madeira com
// janelas acesas, pisca-pisca no beiral e fumaça na chaminé, árvore de Natal enfeitada com presentes, pinheiros nevados,
// boneco de neve, cerca, poste aceso, neve caindo e trenó com renas dando a volta no céu.
// Coordenadas: bloco em x 0..10, z 0..10, terra de y 0 a 3; a capa de neve sobe até y 3,06 (CHAO). Peças "nat_*".
// Posição em `em` [x, z] (não `pos`: o motor reposiciona quem recebe `pos`).
// nat_bloco · nat_lago · nat_casa · nat_arvore · nat_pinheiros · nat_boneco · nat_cerca · nat_poste · nat_presentes
// nat_neve · nat_treno · nat_peixes · nat_montes · nat_patinar
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';

const TOPO = 3, CHAO = TOPO + 0.06;
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function tex(w, h, pintar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const linhaTorta = (g, r, x, y, passos, dx, dy) => { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < passos; k++) { x += (r() - 0.5) * dx; y += dy * (0.5 + r()); g.lineTo(x, y); } g.stroke(); };
const caixa = (pai, mat, x, y, z, w, h, d) => { const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); pai.add(m); return m; };
const brilho = (cor) => new THREE.MeshBasicMaterial({ color: cor, toneMapped: false });

// contorno do lago (encostado no corte +x): [x, z]
const LAGO = [[10.06, 6.3], [8.6, 6.15], [7.4, 6.45], [6.7, 7.2], [6.55, 8.2], [6.85, 9.1], [7.7, 9.65], [8.9, 9.8], [10.06, 9.82]];

let TX = null;
function texturas() {
  if (TX) return TX;
  const neve = tex(1024, 1024, (g, W, H) => { const r = rng(81); g.fillStyle = '#e4eaf3'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, s = 10 + r() * 70; g.fillStyle = r() < 0.55 ? `rgba(160,178,205,${0.05 + r() * 0.08})` : `rgba(255,255,255,${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(x, y, s, s * (0.4 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.7 ? `rgba(255,255,255,${0.4 + r() * 0.6})` : `rgba(150,170,200,${0.2 + r() * 0.3})`; g.fillRect(r() * W, r() * H, 1 + r() * 1.5, 1 + r() * 1.5); } });
  // topo: neve com caminho pisado (porta do chalé → frente), pegadas e trilha até a árvore
  const topo = tex(2048, 2048, (g, W, H) => {
    const r = rng(82), S = W / 10; g.fillStyle = '#e2e9f3'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const x = r() * W, y = r() * H, s = 10 + r() * 90; g.fillStyle = r() < 0.5 ? `rgba(150,170,200,${0.04 + r() * 0.07})` : `rgba(255,255,255,${0.06 + r() * 0.1})`; g.beginPath(); g.ellipse(x, y, s, s * (0.35 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    g.lineCap = 'round';
    const trilha = (pts, lw) => { for (const [k, cor] of [[1.3, 'rgba(150,160,178,0.35)'], [1.0, 'rgba(170,178,192,0.55)'], [0.6, 'rgba(188,192,200,0.5)']]) { g.strokeStyle = cor; g.lineWidth = lw * k * S; g.beginPath(); g.moveTo(pts[0][0] * S, pts[0][1] * S); for (const [x, z] of pts.slice(1)) g.lineTo(x * S, z * S); g.stroke(); }
      for (let i = 0; i < 420 * lw; i++) { const k = Math.floor(r() * (pts.length - 1)), u = r(), x = (pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u + (r() - 0.5) * lw * 0.8) * S, y = (pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u + (r() - 0.5) * lw * 0.8) * S;
        g.fillStyle = r() < 0.6 ? `rgba(120,132,150,${0.25 + r() * 0.3})` : `rgba(255,255,255,${0.3 + r() * 0.4})`; g.beginPath(); g.ellipse(x, y, 3 + r() * 6, 5 + r() * 9, r() * 3, 0, 7); g.fill(); } };
    trilha([[3.0, 4.7], [3.1, 6.0], [3.6, 7.0], [4.6, 8.3], [5.0, 9.4], [5.2, 10.2]], 0.85);
    trilha([[3.3, 5.4], [4.8, 5.2], [6.0, 4.6], [6.7, 4.2]], 0.5);
    trilha([[5.0, 8.6], [6.0, 8.3], [6.7, 8.0]], 0.45);
    for (let i = 0; i < 30; i++) { const u = i / 30, x = (1.2 + u * 1.4) * S + (i % 2 ? 9 : -9), y = (8.7 - u * 2.4) * S; g.fillStyle = 'rgba(120,135,160,0.45)'; g.beginPath(); g.ellipse(x, y, 7, 12, -0.5, 0, 7); g.fill(); } // pegadas de alguém que foi ao pinheiro
    for (let i = 0; i < 26000; i++) { g.fillStyle = r() < 0.75 ? `rgba(255,255,255,${0.4 + r() * 0.6})` : `rgba(140,160,190,${0.15 + r() * 0.25})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  }, false);
  // corte do terreno: capa de neve em camadas, terra escura congelada, pedras, raízes; s.lago [z0, z1] desenha o lago por dentro (face +x)
  const corte = (seed, { lago, eixoInvertido } = {}) => tex(2048, 680, (g, W, H) => {
    const r = rng(seed), sx = W / 10, sy = H / CHAO, Y = (y) => (CHAO - y) * sy;
    g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, W, H);
    const faixa = (y0, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, Y(y0)); for (let x = 0; x <= W; x += 32) g.lineTo(x, Y(y0) + Math.sin(x * 0.012 + seed) * 5 + (r() - 0.5) * 5); g.lineTo(W, H); g.lineTo(0, H); g.fill(); };
    faixa(2.75, '#3b2c22'); faixa(2.2, '#4a3628'); faixa(1.3, '#5a4230'); faixa(0.5, '#4b3a30');
    for (let i = 0; i < 2600; i++) { const x = r() * W, y = Y(r() * 2.9), s = 2 + r() * 16; g.fillStyle = r() < 0.5 ? `rgba(20,14,10,${0.1 + r() * 0.2})` : `rgba(150,120,90,${0.05 + r() * 0.1})`; g.beginPath(); g.ellipse(x, y, s, s * (0.4 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(220,232,250,${0.15 + r() * 0.35})`; g.fillRect(r() * W, Y(1.8 + r() * 1.1), 1 + r() * 2, 1 + r() * 2); } // geada na terra de cima
    for (let i = 0; i < 150; i++) { const x = r() * W, y = Y(r() * 2.6), s = 5 + r() * 24, v = 75 + r() * 65; g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.95})`; g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r() * 0.4), r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 2, y + s * 0.3, s, s * 0.3, 0, 0, 3.1); g.fill(); }
    for (let i = 0; i < 50; i++) { g.strokeStyle = `rgba(${40 + r() * 25},${28 + r() * 15},18,${0.7 + r() * 0.3})`; g.lineWidth = 1 + r() * 4; linhaTorta(g, r, r() * W, Y(2.95), 8 + r() * 8, 50, 10 + r() * 12); }
    if (lago) { // lago por dentro: gelo em cima, água escura em bacia, plantas no fundo
      const [z0, z1] = lago, X = (z) => (eixoInvertido ? 10 - z : z) * sx, a = Math.min(X(z0), X(z1)), b = Math.max(X(z0), X(z1)), fundo = (u) => TOPO - 0.2 - 1.25 * Math.sin(Math.PI * u) ** 0.7;
      g.fillStyle = '#1d5466'; g.beginPath(); g.moveTo(a, Y(TOPO)); for (let k = 0; k <= 40; k++) { const u = k / 40; g.lineTo(a + (b - a) * u, Y(fundo(u))); } g.lineTo(b, Y(TOPO)); g.fill();
      const gr = g.createLinearGradient(0, Y(TOPO), 0, Y(TOPO - 1.5)); gr.addColorStop(0, 'rgba(110,190,210,0.6)'); gr.addColorStop(1, 'rgba(8,30,40,0.5)'); g.fillStyle = gr; g.fill();
      for (let i = 0; i < 60; i++) { const u = r(), x = a + (b - a) * u, yb = fundo(u); g.strokeStyle = `rgba(${30 + r() * 30},${70 + r() * 40},${40},${0.7})`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, Y(yb)); g.quadraticCurveTo(x + (r() - 0.5) * 20, Y(yb + 0.2), x + (r() - 0.5) * 14, Y(yb + 0.15 + r() * 0.4)); g.stroke(); }
      for (let i = 0; i < 40; i++) { const u = r(), x = a + (b - a) * u, y = Y(fundo(u) + 0.04); g.fillStyle = `rgb(${60 + r() * 40},${62 + r() * 40},${60 + r() * 30})`; g.beginPath(); g.ellipse(x, y, 6 + r() * 12, 4 + r() * 6, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(200,235,255,${0.15 + r() * 0.3})`; g.beginPath(); g.arc(a + r() * (b - a), Y(TOPO - 0.15 - r() * 0.9), 1 + r() * 3, 0, 7); g.fill(); } // bolhas presas
          }
    // capa de neve (de TOPO-0.1 até o topo da textura), com camadas e brilho
    g.fillStyle = '#dfe6f0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); for (let x = W; x >= 0; x -= 24) g.lineTo(x, Y(TOPO - 0.24) + Math.sin(x * 0.02 + seed) * 4 + (r() - 0.5) * 4); g.fill();
    if (lago) { const [z0, z1] = lago, X = (z) => (eixoInvertido ? 10 - z : z) * sx, a = Math.min(X(z0), X(z1)), b = Math.max(X(z0), X(z1)); g.fillStyle = '#a9d2e6'; g.fillRect(a + 6, Y(CHAO), b - a - 12, (CHAO - 2.88) * sy); g.fillStyle = 'rgba(255,255,255,0.6)'; for (let i = 0; i < 30; i++) g.fillRect(a + 6 + r() * (b - a - 40), Y(CHAO - 0.03) + r() * 0.12 * sy, 8 + r() * 30, 1.5); }
    for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(150,170,200,0.45)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x += 24) g.lineTo(x, Y(CHAO - 0.07 - k * 0.07) + Math.sin(x * 0.015 + k * 2 + seed) * 3); g.stroke(); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; g.fillRect(r() * W, r() * Y(TOPO - 0.22), 1 + r() * 2, 1 + r() * 2); }
  }, false);
  const madeira = tex(512, 512, (g, W, H) => { const r = rng(83); g.fillStyle = '#5a3a24'; g.fillRect(0, 0, W, H); // toras horizontais
    for (let y = 0; y < H; y += 32) { const v = 0.75 + r() * 0.35; g.fillStyle = `rgb(${110 * v},${72 * v},${44 * v})`; g.fillRect(0, y + 2, W, 28); const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = gr; g.fillRect(0, y, W, 32);
      for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(40,24,14,${0.2 + r() * 0.3})`; g.lineWidth = 1; g.beginPath(); const yy = y + 6 + r() * 20; g.moveTo(r() * W, yy); g.lineTo(r() * W, yy + (r() - 0.5) * 3); g.stroke(); } } });
  const telhado = tex(512, 512, (g, W, H) => { const r = rng(84); g.fillStyle = '#eef3f9'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) { const x = r() * W, y = r() * H, s = 10 + r() * 50; g.fillStyle = `rgba(150,170,200,${0.05 + r() * 0.08})`; g.beginPath(); g.ellipse(x, y, s, s * 0.4, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; g.fillRect(r() * W, r() * H, 1, 1); } });
  const pedra = tex(256, 256, (g, W, H) => { const r = rng(85); g.fillStyle = '#5b5552'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 28) for (let x = (y / 28) % 2 ? -20 : 0; x < W; x += 40) { const v = 0.7 + r() * 0.4; g.fillStyle = `rgb(${120 * v},${112 * v},${106 * v})`; g.beginPath(); g.ellipse(x + 20, y + 14, 18, 12, 0, 0, 7); g.fill(); } });
  const gelo = tex(1024, 1024, (g, W, H) => { const r = rng(86); g.fillStyle = '#8fb8d2'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 300; i++) { const x = r() * W, y = r() * H, s = 20 + r() * 120; g.fillStyle = r() < 0.5 ? `rgba(220,240,255,${0.05 + r() * 0.12})` : `rgba(40,80,110,${0.05 + r() * 0.12})`; g.beginPath(); g.ellipse(x, y, s, s * 0.5, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(240,250,255,${0.3 + r() * 0.4})`; g.lineWidth = 1 + r() * 1.5; g.beginPath(); const cx = W * (0.35 + r() * 0.3), cy = H * (0.35 + r() * 0.3), rr = 80 + r() * 300, a0 = r() * 6.3; g.ellipse(cx, cy, rr, rr * (0.6 + r() * 0.4), r() * 3, a0, a0 + 0.8 + r() * 2.5); g.stroke(); } // riscos de patins
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.3})`; g.lineWidth = 1; linhaTorta(g, r, r() * W, r() * H, 5, 50, 20); } }, false);
  const fumaca = tex(128, 128, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, false);
  const floco = tex(64, 64, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, false);
  TX = { neve, topo, corte, madeira, telhado, pedra, gelo, fumaca, floco };
  return TX;
}
let MNEVE = null;
const neveMat = () => MNEVE ??= new THREE.MeshStandardMaterial({ map: texturas().neve, color: '#ffffff', roughness: 0.82 });

// pisca-pisca: lâmpadas em grupos de cor que piscam em padrões diferentes (material compartilhado por grupo)
const CORES_PISCA = ['#ff3b30', '#ffcc33', '#33d66a', '#3d8bff', '#ff7ad9'];
function piscaPisca(seed) {
  const mats = CORES_PISCA.map((c) => ({ m: brilho(c), base: new THREE.Color(c) })), geo = new THREE.SphereGeometry(1, 8, 6), r = rng(seed);
  return {
    lampada(pai, x, y, z, raio = 0.03) { const k = Math.floor(r() * mats.length), b = new THREE.Mesh(geo, mats[k].m); b.scale.setScalar(raio); b.position.set(x, y, z); pai.add(b); return b; },
    tick(t) { mats.forEach(({ m, base }, i) => { const fase = Math.floor(t * 1.6 + i * 0.7) % 4, k = (i + fase) % 3 === 0 ? 0.25 : 1.0 - 0.15 * Math.sin(t * 3 + i); m.color.copy(base).multiplyScalar(k * 1.6); }); },
  };
}
// cone irregular de pinheiro: ponta das galhadas serrilhada, neve por cima (cores por vértice)
function camadaPinheiro(R, h, r, nevado = 0.55) {
  const N = 26, geo = new THREE.ConeGeometry(R, h, N, 3, true), p = geo.attributes.position, n = p.count, cor = new Float32Array(n * 3);
  const verde = new THREE.Color('#1d3b26'), verde2 = new THREE.Color('#2b5232'), branco = new THREE.Color('#e9eff7'), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z), a = Math.atan2(z, x), u = (y + h / 2) / h; // u: 0 base, 1 ponta
    if (rr > 1e-4) { const k = Math.round((a / (Math.PI * 2)) * N), ponta = k % 2 === 0, f = (ponta ? 1.12 : 0.86) * (0.92 + r() * 0.16) * (u < 0.01 ? 1 : 1 - 0.05 * (1 - u)); p.setX(i, x * f); p.setZ(i, z * f); if (u < 0.01) p.setY(i, y - (ponta ? 0.12 * h : 0)); }
    const nev = THREE.MathUtils.smoothstep(u + (r() - 0.5) * 0.5, 1 - nevado, 1.05);
    c.copy(r() < 0.5 ? verde : verde2).lerp(branco, Math.min(1, nev * 1.1)); cor[i * 3] = c.r; cor[i * 3 + 1] = c.g; cor[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3)); geo.computeVertexNormals();
  return geo;
}
let MPINHO = null;
const pinhoMat = () => MPINHO ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
function pinheiro(H, r, nevado) {
  const g = new THREE.Group(), tronco = sombra(new THREE.Mesh(new THREE.CylinderGeometry(H * 0.035, H * 0.05, H * 0.3, 8), new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 1 }))); tronco.position.y = H * 0.15; g.add(tronco);
  const camadas = 5, cam = [];
  for (let k = 0; k < camadas; k++) { const u = k / camadas, R = H * 0.33 * (1 - u * 0.78), h = H * 0.34 * (1 - u * 0.35), y = H * 0.16 + u * H * 0.68 + h / 2;
    const m = sombra(new THREE.Mesh(camadaPinheiro(R, h, r, nevado), pinhoMat())); m.position.y = y; m.rotation.y = r() * 6.3; g.add(m); cam.push({ R, h, y }); }
  return { g, cam };
}

export const PECAS_NATAL = {
  // Bloco de terra com capa de neve. Face +x mostra o lago por dentro (s.lago [z0, z1]).
  nat_bloco(ctx, s) {
    const T = texturas(), g = new THREE.Group(), lago = s.lago ?? [6.3, 9.82];
    const lado = (seed, op) => new THREE.MeshStandardMaterial({ map: T.corte(seed, op), roughness: 1 });
    // água do lago no corte com leve brilho próprio (senão a face na sombra fica preta)
    const emis = tex(2048, 680, (c, W, H) => { const sx = W / 10, sy = H / CHAO, Y = (y) => (CHAO - y) * sy, a = (10 - lago[1]) * sx, b = (10 - lago[0]) * sx;
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H); const gr = c.createLinearGradient(0, Y(TOPO), 0, Y(TOPO - 1.4)); gr.addColorStop(0, '#5fb6cc'); gr.addColorStop(1, '#0b2a36'); c.fillStyle = gr;
      c.beginPath(); c.moveTo(a, Y(2.88)); for (let k = 0; k <= 40; k++) { const u = k / 40; c.lineTo(a + (b - a) * u, Y(TOPO - 0.2 - 1.25 * Math.sin(Math.PI * u) ** 0.7)); } c.lineTo(b, Y(2.88)); c.fill(); }, false);
    const ladoLago = lado(91, { lago, eixoInvertido: true }); ladoLago.emissiveMap = emis; ladoLago.emissive = new THREE.Color('#ffffff'); ladoLago.emissiveIntensity = s.brilho_agua ?? 0.45;
    const mats = [ladoLago, lado(92), new THREE.MeshStandardMaterial({ map: T.topo, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: '#1a120c' }), lado(93), lado(94)];
    const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(10, CHAO, 10), mats), true, true); m.position.set(5, CHAO / 2, 5); g.add(m);
    // beirada de neve arredondada que transborda um pouco o corte (cara de diorama nevado); some onde o lago encosta no corte
    const tira = (x0, x1, z0, z1) => { const b = sombra(new THREE.Mesh(new RoundedBoxGeometry(x1 - x0, 0.13, z1 - z0, 2, 0.06), neveMat()), true, true); b.position.set((x0 + x1) / 2, CHAO - 0.05, (z0 + z1) / 2); g.add(b); };
    tira(-0.08, 10.08, 9.88, 10.08); tira(-0.08, 10.08, -0.08, 0.12); tira(-0.08, 0.12, 0.1, 9.9);
    tira(9.88, 10.08, 0.1, lago[0] - 0.05);
    const base = sombra(new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.35, 10.6), new THREE.MeshStandardMaterial({ color: '#2a1b12', roughness: 0.5 })), false, true); base.position.set(5, -0.175, 5); g.add(base);
    return { obj: g, props: {} };
  },

  // Lago congelado (placa de gelo brilhante no contorno LAGO), um pouco acima da neve.
  nat_lago(ctx, s) {
    const T = texturas(), pts = (s.contorno ?? LAGO).map(([x, z]) => new THREE.Vector2(x, -z));
    const curva = new THREE.SplineCurve(pts), forma = new THREE.Shape(curva.getPoints(60));
    const geo = new THREE.ShapeGeometry(forma, 4); geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - 6.5) / 3.6, (p.getZ(i) - 6.2) / 3.6);
    const gelo = sombra(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: T.gelo, color: '#cfe6f5', roughness: 0.12, metalness: 0.15, envMapIntensity: 3, emissive: s.emissivo ?? '#000000' })), false, true); gelo.position.y = CHAO + 0.004;
    // margem de neve amontoada em volta (menos no lado do corte)
    const g = new THREE.Group(); g.add(gelo); const r = rng(s.seed ?? 95), cp = curva.getSpacedPoints(46);
    for (const q of cp) { if (q.x > (s.corte_x ?? 9.9)) continue; const m = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.22 + r() * 0.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), neveMat())); m.scale.y = 0.45 + r() * 0.3; m.position.set(q.x, CHAO - 0.03, -q.y); g.add(m); }
    return { obj: g, props: {} };
  },

  // Chalé de toras: fachada para +z, janelas acesas, porta com guirlanda, chaminé com fumaça, neve no telhado, pingentes de gelo e pisca-pisca.
  // s.em [x, z] · s.largura · s.fundo · s.altura · s.luz · s.tinta (multiplica a madeira)
  nat_casa(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 96), [cx, cz] = s.em ?? [3, 3], L = s.largura ?? 3.4, F = s.fundo ?? 3.0, A = s.altura ?? 1.9, P = L * 0.55;
    g.position.set(cx, CHAO, cz); g.rotation.y = THREE.MathUtils.degToRad(s.giro ?? 0); // s.giro (04/12): 180 = fachada para -z
    const mad = T.madeira.clone(); mad.repeat.set(L / 1.5, A / 1.0); mad.needsUpdate = true;
    const parede = new THREE.MeshStandardMaterial({ map: mad, color: s.tinta ?? '#ffffff', roughness: 0.9 }), escuro = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.9 }), branco = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.8 });
    const janelaM = brilho('#ffb35c'), fz = F / 2;
    caixa(g, parede, 0, A / 2, 0, L, A, F);
    // frontões (fachada e fundo)
    const tri = new THREE.Shape([new THREE.Vector2(-L / 2, 0), new THREE.Vector2(L / 2, 0), new THREE.Vector2(0, P)]);
    const madF = T.madeira.clone(); madF.repeat.set(0.6, 0.6); madF.needsUpdate = true;
    for (const zz of [fz - 0.12, -fz]) { const fr = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false }), new THREE.MeshStandardMaterial({ map: madF, roughness: 0.9 }))); fr.position.set(0, A, zz); g.add(fr); }
    // telhado com neve grossa por cima e beiral escuro
    const meia = Math.hypot(L / 2 + 0.35, P + 0.2), ang = Math.atan2(P + 0.2, L / 2 + 0.35), tel = T.telhado.clone(); tel.repeat.set(1.5, 1.5); tel.needsUpdate = true;
    const neveTel = new THREE.MeshStandardMaterial({ map: tel, roughness: 0.8 }), ripas = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.9 });
    const beirais = [];
    for (const sx of [-1, 1]) {
      const lado = new THREE.Group(); lado.position.set(sx * (L / 4 + 0.08), A + P / 2 + 0.02, 0); lado.rotation.z = -sx * ang; g.add(lado);
      caixa(lado, ripas, 0, 0, 0, meia, 0.1, F + 0.5);
      const nv = sombra(new THREE.Mesh(new RoundedBoxGeometry(meia + 0.02, 0.2, F + 0.56, 2, 0.08), neveTel)); nv.position.y = 0.14; lado.add(nv);
      beirais.push({ lado, sx });
    }
    // pingentes de gelo e pisca-pisca no beiral (linha de baixo de cada água)
    const pisca = piscaPisca(s.seed ?? 97), geloM = new THREE.MeshStandardMaterial({ color: '#d8efff', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 });
    for (const sx of [-1, 1]) { const x = sx * (L / 2 + 0.33), y = A - 0.06;
      for (let k = 0; k <= 16; k++) { const z = -fz - 0.22 + (F + 0.44) * k / 16; pisca.lampada(g, x, y - 0.06 - 0.05 * Math.sin(k / 16 * Math.PI * 4) ** 2, z, 0.035);
        if (r() < 0.7) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08 + r() * 0.22, 5), geloM); c.rotation.x = Math.PI; c.position.set(x + sx * 0.01, y - 0.06 - c.geometry.parameters.height / 2, z + 0.06); g.add(c); } } }
    for (let k = 0; k <= 14; k++) { const u = k / 14, x = -L / 2 - 0.3 + u * (L + 0.6), y = A + (P + 0.05) * (1 - Math.abs(u - 0.5) * 2) + 0.02; pisca.lampada(g, x, y, fz + 0.3, 0.035); } // contorno do frontão
    // janelas acesas (fachada e laterais) com moldura em cruz e floreira de neve
    const janela = (x, y, z, ry, w = 0.55, h = 0.62) => { const j = new THREE.Group(); j.position.set(x, y, z); j.rotation.y = ry; g.add(j);
      const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), janelaM); v.position.z = 0.012; j.add(v);
      caixa(j, branco, 0, 0, 0.03, 0.04, h, 0.03); caixa(j, branco, 0, 0, 0.03, w, 0.04, 0.03);
      for (const [dx, dy, ww, hh] of [[-w / 2, 0, 0.06, h + 0.06], [w / 2, 0, 0.06, h + 0.06], [0, h / 2, w + 0.06, 0.06], [0, -h / 2, w + 0.12, 0.07]]) caixa(j, branco, dx, dy, 0.03, ww, hh, 0.06);
      const nv = sombra(new THREE.Mesh(new RoundedBoxGeometry(w + 0.16, 0.07, 0.16, 1, 0.03), neveMat())); nv.position.set(0, -h / 2 + 0.06, 0.09); j.add(nv); };
    janela(-L * 0.28, A * 0.52, fz, 0); janela(L * 0.3, A * 0.52, fz, 0);
    for (const sx of [-1, 1]) for (const zz of [-F * 0.22, F * 0.24]) janela(sx * L / 2, A * 0.52, zz, sx * Math.PI / 2, 0.5, 0.55);
    const oc = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), janelaM); oc.position.set(0, A + P * 0.42, fz + 0.005); g.add(oc);
    // porta vermelha com guirlanda e degrau de neve
    const porta = caixa(g, new THREE.MeshStandardMaterial({ color: '#7a1c18', roughness: 0.6 }), 0.02, 0.62, fz + 0.03, 0.62, 1.24, 0.05);
    caixa(g, branco, 0.02, 1.27, fz + 0.04, 0.74, 0.06, 0.07); caixa(g, branco, -0.31, 0.62, fz + 0.04, 0.06, 1.26, 0.07); caixa(g, branco, 0.35, 0.62, fz + 0.04, 0.06, 1.26, 0.07);
    const coroa = sombra(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 16), new THREE.MeshStandardMaterial({ color: '#1f4a28', roughness: 0.9 }))); coroa.position.set(0.02, 0.92, fz + 0.09); g.add(coroa);
    caixa(g, new THREE.MeshStandardMaterial({ color: '#c0161c', roughness: 0.5 }), 0.02, 0.78, fz + 0.12, 0.1, 0.06, 0.03);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, b = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshStandardMaterial({ color: '#d11d22', roughness: 0.4 })); b.position.set(0.02 + Math.cos(a) * 0.15, 0.92 + Math.sin(a) * 0.15, fz + 0.14); g.add(b); }
    caixa(g, escuro, 0.29 - 0.02, 0.62, fz + 0.065, 0.04, 0.04, 0.03);
    const deg = sombra(new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.14, 0.5, 1, 0.05), neveMat())); deg.position.set(0.02, 0.05, fz + 0.27); g.add(deg);
    // lanterna da porta
    const lant = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.09), brilho('#ffd08a')); lant.position.set(-0.5, 1.15, fz + 0.08); g.add(lant);
    // chaminé de pedra
    const ped = T.pedra.clone(); ped.repeat.set(1, 3); ped.needsUpdate = true;
    const ch = caixa(g, new THREE.MeshStandardMaterial({ map: ped, roughness: 0.95 }), L * 0.26, A + P * 0.65, -F * 0.18, 0.42, P * 1.3 + 0.5, 0.42);
    const topoCh = sombra(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.1, 0.5, 1, 0.04), neveMat())); topoCh.position.set(L * 0.26, A + P * 1.3 + 0.03 + 0.0, -F * 0.18); topoCh.position.y = ch.position.y + ch.geometry.parameters.height / 2 + 0.04; g.add(topoCh);
    const bocaY = topoCh.position.y + 0.05;
    const fum = [], fr = rng(98); for (let i = 0; i < 14; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.fumaca, color: '#c9ccd6', transparent: true, opacity: 0, depthWrite: false, fog: false })); m.renderOrder = 6; g.add(m); fum.push({ m, f: i / 14, w: fr() * 6 }); }
    // luz quente que sai das janelas e da porta (sem sombra: barata)
    const I = (s.luz ?? 3.5) * ctx.multLuz, luzF = new THREE.PointLight('#ffa552', I, 5.5, 2); luzF.position.set(0, 1.0, fz + 0.7); g.add(luzF);
    const luzL = new THREE.PointLight('#ffa552', I * 0.45, 3.5, 2); luzL.position.set(L / 2 + 0.6, 1.0, 0); g.add(luzL);
    return { obj: g, props: {}, tick(t) {
      pisca.tick(t);
      const tr = 0.9 + 0.05 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 17.9); luzF.intensity = I * tr; janelaM.color.setRGB(1.0 * tr * 1.15, 0.7 * tr * 1.15, 0.36 * tr * 1.15);
      for (const p of fum) { const u = (t * 0.12 + p.f) % 1; p.m.position.set(L * 0.26 + u * 0.9 + 0.12 * Math.sin(t * 0.7 + p.w), bocaY + u * 2.4, -F * 0.18 - u * 0.3); const sc = 0.25 + u * 1.1; p.m.scale.set(sc, sc, 1); p.m.material.opacity = 0.35 * Math.min(1, u * 6) * (1 - u); }
    } };
  },

  // Árvore de Natal enfeitada: camadas de pinheiro, bolas, pisca-pisca em espiral, estrela que brilha. s.em · s.altura · s.luz
  nat_arvore(ctx, s) {
    const r = rng(s.seed ?? 101), [px, pz] = s.em ?? [7.2, 3.2], H = s.altura ?? 3.6, { g, cam } = pinheiro(H, r, s.nevado ?? 0.35);
    g.position.set(px, CHAO - 0.02, pz);
    const cores = ['#c8141c', '#e0b43a', '#c8141c', '#2a5ec8', '#e8e8ec'], bolas = cores.map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.75, roughness: 0.22, envMapIntensity: 4 }));
    const sup = (u, a) => { const y0 = H * 0.16, y1 = H * 0.92, y = y0 + u * (y1 - y0); let R = 0; for (const c of cam) { const v = (y - (c.y - c.h / 2)) / c.h; if (v >= 0 && v <= 1) R = Math.max(R, c.R * (1 - v)); } return [Math.cos(a) * R, y, Math.sin(a) * R]; };
    for (let i = 0; i < (s.bolas ?? 60); i++) { const u = Math.pow(r(), 1.3) * 0.92, a = r() * 6.28, [x, y, z] = sup(u, a); const b = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.06 + r() * 0.03, 10, 8), bolas[i % bolas.length]), true, false); b.position.set(x * 0.98, y - 0.05, z * 0.98); g.add(b); }
    const pisca = piscaPisca(s.seed ?? 102);
    for (let i = 0; i < 150; i++) { const u = i / 150, a = u * 6.28 * 7, [x, y, z] = sup(u * 0.95, a); pisca.lampada(g, x * 1.01, y - 0.02, z * 1.01, 0.028); }
    // estrela
    const est = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 0.09 : 0.22; k ? est.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : est.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const estM = brilho('#ffd75a'), estrela = new THREE.Mesh(new THREE.ExtrudeGeometry(est, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), estM); estrela.position.set(0, H + 0.08, 0); g.add(estrela);
    const I = (s.luz ?? 2.2) * ctx.multLuz, luz = new THREE.PointLight('#ffcf7a', I, 5, 2); luz.position.set(0.4, H * 0.3, 1.9); g.add(luz);
    return { obj: g, props: {}, alvos: { topo: new THREE.Vector3(px, CHAO + H, pz) }, tick(t) {
      pisca.tick(t + 0.4); estrela.rotation.y = t * 0.6; const k = 1.4 + 0.35 * Math.sin(t * 2.1); estM.color.setRGB(k, k * 0.82, k * 0.38); luz.intensity = I * (0.9 + 0.1 * Math.sin(t * 1.6)); } };
  },

  // Pinheiros nevados sem enfeite. s.lista [[x, z, altura]]
  nat_pinheiros(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 103);
    for (const [x, z, h] of s.lista ?? []) { const p = pinheiro(h, r, 0.75).g; p.position.set(x, CHAO - 0.02, z); p.rotation.y = r() * 6.3; g.add(p);
      const m = sombra(new THREE.Mesh(new THREE.SphereGeometry(h * 0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), neveMat())); m.scale.y = 0.35; m.position.set(x, CHAO - 0.02, z); g.add(m); }
    return { obj: g, props: {} };
  },

  // Boneco de neve: três bolas, olhos e botões de carvão, nariz de cenoura, cachecol, cartola, braços de galho. s.em · s.giro
  nat_boneco(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 104), [px, pz] = s.em ?? [3.8, 7.6], carvao = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.8 });
    g.position.set(px, CHAO - 0.05, pz); g.rotation.y = THREE.MathUtils.degToRad(s.giro ?? 20);
    let y = 0; const bolas = [0.42, 0.31, 0.22], ys = [];
    for (const R of bolas) { const geo = new THREE.SphereGeometry(R, 20, 14), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (r() - 0.5) * 0.05; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.94, p.getZ(i) * k); } geo.computeVertexNormals();
      const m = sombra(new THREE.Mesh(geo, neveMat())); y += R * 0.85; m.position.y = y; g.add(m); ys.push(y); y += R * 0.85; }
    const [, y2, y3] = ys, R3 = bolas[2];
    for (const dx of [-0.08, 0.08]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), carvao); o.position.set(dx, y3 + 0.06, R3 * 0.92); g.add(o); }
    for (let k = -2; k <= 2; k++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.017, 5, 4), carvao); o.position.set(k * 0.04, y3 - 0.08 - Math.abs(k) * -0.012, R3 * 0.93); g.add(o); }
    const nariz = sombra(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 8), new THREE.MeshStandardMaterial({ color: '#e0661c', roughness: 0.6 }))); nariz.rotation.x = Math.PI / 2; nariz.position.set(0, y3, R3 + 0.09); g.add(nariz);
    for (const yy of [y2 + 0.1, y2 - 0.05, ys[0] + 0.15]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), carvao); b.position.set(0, yy, (yy > y2 - 0.1 ? bolas[1] : bolas[0]) * 0.95); g.add(b); }
    const lenco = new THREE.MeshStandardMaterial({ color: '#b3161c', roughness: 0.9 });
    const cach = sombra(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 20), lenco)); cach.rotation.x = Math.PI / 2; cach.position.y = y3 - R3 * 0.8; g.add(cach);
    const ponta = caixa(g, lenco, 0.1, y3 - R3 * 0.8 - 0.16, 0.18, 0.09, 0.3, 0.03); ponta.rotation.z = 0.2;
    const cart = new THREE.Group(); cart.position.set(0, y3 + R3 * 0.85, 0); cart.rotation.z = -0.12; g.add(cart);
    const cartM = new THREE.MeshStandardMaterial({ color: '#16141a', roughness: 0.6 });
    cart.add(sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 20), cartM))); const cop = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.26, 20), cartM)); cop.position.y = 0.14; cart.add(cop);
    const fita = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.05, 20), lenco); fita.position.y = 0.05; cart.add(fita);
    const galhoM = new THREE.MeshStandardMaterial({ color: '#3d2a1a', roughness: 1 }), bracos = [];
    for (const sx of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(sx * bolas[1] * 0.85, y2 + 0.08, 0); g.add(pv);
      const b = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.6, 5), galhoM)); b.position.x = sx * 0.28; b.rotation.z = sx * (Math.PI / 2 - 0.5); pv.add(b);
      const d = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.15, 4), galhoM)); d.position.set(sx * 0.45, 0.28, 0); d.rotation.z = sx * 0.3; pv.add(d); bracos.push([pv, sx]); }
    return { obj: g, props: {}, tick(t) { const [pv, sx] = bracos[1]; pv.rotation.z = sx * (0.05 + 0.25 * Math.max(0, Math.sin(t * 0.9)) ** 3); } }; // acena de vez em quando
  },

  // Cerca de madeira com neve em cima. s.de [x,z] s.ate [x,z] s.altura
  nat_cerca(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 105), [ax, az] = s.de, [bx, bz] = s.ate, A = s.altura ?? 0.7, L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
    const piv = new THREE.Group(); piv.position.set(ax, CHAO - 0.04, az); piv.rotation.y = -ang; g.add(piv);
    const mad = new THREE.MeshStandardMaterial({ color: '#5c3f28', roughness: 0.95 }), n = Math.max(2, Math.round(L / 0.9));
    for (let i = 0; i <= n; i++) { const x = L * i / n, h = A * (0.95 + r() * 0.1); caixa(piv, mad, x, h / 2, 0, 0.09, h, 0.09).rotation.z = (r() - 0.5) * 0.06;
      const nv = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), neveMat())); nv.scale.y = 0.7; nv.position.set(x, h, 0); piv.add(nv); }
    for (const y of [A * 0.35, A * 0.75]) { caixa(piv, mad, L / 2, y, 0.05, L, 0.08, 0.035); const nv = sombra(new THREE.Mesh(new RoundedBoxGeometry(L, 0.05, 0.06, 1, 0.02), neveMat())); nv.position.set(L / 2, y + 0.06, 0.05); piv.add(nv); }
    return { obj: g, props: {} };
  },

  // Poste de rua antigo com lanterna acesa e laço vermelho. s.em · s.altura · s.intensidade
  nat_poste(ctx, s) {
    const g = new THREE.Group(), [px, pz] = s.em ?? [5.4, 5.6], H = s.altura ?? 2.4, ferro = new THREE.MeshStandardMaterial({ color: '#17181c', metalness: 0.6, roughness: 0.45 });
    g.position.set(px, CHAO - 0.03, pz);
    g.add(sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, H, 10), ferro))).children.at(-1).position.y = H / 2;
    const base = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.25, 10), ferro)); base.position.y = 0.12; g.add(base);
    const vidroM = brilho('#ffd9a0'), lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.26, 6), vidroM); lamp.position.y = H + 0.12; g.add(lamp);
    const tampa = sombra(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 6), ferro)); tampa.position.y = H + 0.32; g.add(tampa);
    const nv = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), neveMat())); nv.scale.y = 0.5; nv.position.y = H + 0.36; g.add(nv);
    const laco = new THREE.MeshStandardMaterial({ color: '#c0161c', roughness: 0.5 });
    for (const sx of [-1, 1]) { const l = sombra(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 5, 10), laco)); l.position.set(sx * 0.05, H - 0.2, 0.07); l.scale.y = 0.7; g.add(l); }
    const I = (s.intensidade ?? 4) * ctx.multLuz, luz = new THREE.PointLight('#ffc27a', I, s.alcance ?? 6, 2); luz.position.set(0, H + 0.1, 0); luz.castShadow = true; luz.shadow.mapSize.set(1024, 1024); luz.shadow.bias = -0.003; g.add(luz);
    return { obj: g, props: {}, luz, tick(t) { luz.intensity = I * (0.96 + 0.04 * Math.sin(t * 11)); } };
  },

  // Presentes embrulhados (caixas com fita e laço). s.lista [[x, z, w, h, d, cor, fita, giro]]
  nat_presentes(ctx, s) {
    const g = new THREE.Group();
    for (const [x, z, w, h, d, cor, fita = '#e8c24a', giro = 0] of s.lista ?? []) {
      const p = new THREE.Group(); p.position.set(x, CHAO - 0.02, z); p.rotation.y = THREE.MathUtils.degToRad(giro); g.add(p);
      const m = sombra(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.015), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.45 }))); m.position.y = h / 2; p.add(m);
      const fm = new THREE.MeshStandardMaterial({ color: fita, metalness: 0.5, roughness: 0.3 });
      caixa(p, fm, 0, h / 2, 0, w + 0.008, h + 0.008, 0.04); caixa(p, fm, 0, h / 2, 0, 0.04, h + 0.008, d + 0.008);
      for (const a of [0.7, -0.7]) { const l = sombra(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 5, 10), fm)); l.position.set(Math.sin(a) * 0.04, h + 0.035, 0); l.rotation.set(0, a + Math.PI / 2, 0.5); p.add(l); }
    }
    return { obj: g, props: {} };
  },

  // Montes de neve (dunas baixas). s.lista [[x, z, raio, altura, alongar, giro]]
  nat_montes(ctx, s) {
    const g = new THREE.Group();
    for (const [x, z, R, h = 0.25, al = 1, giro = 0] of s.lista ?? []) { const m = sombra(new THREE.Mesh(new THREE.SphereGeometry(R, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), neveMat())); m.scale.set(al, h / R, 1); m.rotation.y = THREE.MathUtils.degToRad(giro); m.position.set(x, CHAO - 0.03, z); g.add(m); }
    return { obj: g, props: {} };
  },

  // Neve caindo sobre o diorama (pontos que voltam ao topo). s.n · s.area [x0, x1, z0, z1] · s.altura [y0, y1] · s.vel
  nat_neve(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 106), n = s.n ?? 2600, [x0, x1, z0, z1] = s.area ?? [-1.5, 11.5, -1.5, 11.5], [y0, y1] = s.altura ?? [CHAO, 13];
    const pos = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) base.push({ x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), y: r(), v: (s.vel ?? 0.55) * (0.7 + r() * 0.6), f: r() * 6.3, a: 0.05 + r() * 0.15 });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: T.floco, color: '#f4f8ff', size: s.tamanho ?? 0.07, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 7;
    const H = y1 - y0;
    return { obj: pts, props: {}, tick(t) { for (let i = 0; i < n; i++) { const b = base[i], u = ((b.y - t * b.v / H) % 1 + 1) % 1; pos[i * 3] = b.x + b.a * Math.sin(t * 0.8 + b.f) + 0.3 * Math.sin(t * 0.13 + b.f); pos[i * 3 + 1] = y0 + u * H; pos[i * 3 + 2] = b.z + b.a * Math.cos(t * 0.7 + b.f); }
      geo.attributes.position.needsUpdate = true; } };
  },

  // Trenó com renas dando voltas no céu (a da frente com nariz vermelho aceso). s.centro [x, y, z] · s.raio · s.periodo · s.fase
  nat_treno(ctx, s) {
    const g = new THREE.Group(), [cx, cy, cz] = s.centro ?? [5, 9, 5], R = s.raio ?? 8, P = s.periodo ?? 16, E = s.escala ?? 1;
    const conj = new THREE.Group(); conj.scale.setScalar(E); g.add(conj);
    const vermelho = new THREE.MeshStandardMaterial({ color: '#b3141a', roughness: 0.45 }), ouro = new THREE.MeshStandardMaterial({ color: '#d4a63a', metalness: 0.8, roughness: 0.3 }), marrom = new THREE.MeshStandardMaterial({ color: '#6b4426', roughness: 0.85 });
    const branco = new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.8 }), pele = new THREE.MeshStandardMaterial({ color: '#e5b49a', roughness: 0.7 }), chifre = new THREE.MeshStandardMaterial({ color: '#c9b08a', roughness: 0.8 });
    // trenó (frente para +x local)
    caixa(conj, vermelho, 0, 0.35, 0, 1.0, 0.35, 0.6); caixa(conj, vermelho, -0.42, 0.62, 0, 0.2, 0.3, 0.6); const bico = caixa(conj, vermelho, 0.5, 0.48, 0, 0.18, 0.3, 0.6); bico.rotation.z = -0.5;
    for (const z of [-0.28, 0.28]) { const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.55, 0.12, z), new THREE.Vector3(0.4, 0.05, z), new THREE.Vector3(0.7, 0.2, z), new THREE.Vector3(0.65, 0.4, z)]); conj.add(sombra(new THREE.Mesh(new THREE.TubeGeometry(curva, 16, 0.025, 5, false), ouro))); caixa(conj, ouro, -0.2, 0.15, z, 0.03, 0.12, 0.03); caixa(conj, ouro, 0.25, 0.13, z, 0.03, 0.12, 0.03); }
    // Papai Noel (bonequinho) e o saco
    const corpo = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), vermelho)); corpo.scale.y = 1.15; corpo.position.set(-0.08, 0.75, 0); conj.add(corpo);
    caixa(conj, new THREE.MeshStandardMaterial({ color: '#141212' }), -0.08, 0.68, 0, 0.42, 0.06, 0.42).scale.set(1, 1, 1);
    const cab = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), pele)); cab.position.set(-0.06, 1.05, 0); conj.add(cab);
    const barba = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), branco)); barba.position.set(0.0, 1.03, 0); barba.rotation.z = 0.5; conj.add(barba);
    const gorro = sombra(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 10), vermelho)); gorro.position.set(-0.09, 1.22, 0); gorro.rotation.z = 0.5; conj.add(gorro);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), branco); pom.position.set(-0.2, 1.31, 0); conj.add(pom);
    const aba = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 14), branco); aba.rotation.x = Math.PI / 2; aba.position.set(-0.07, 1.12, 0); conj.add(aba);
    const saco = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: '#7a5a34', roughness: 1 }))); saco.position.set(-0.45, 0.85, 0.05); saco.scale.y = 1.1; conj.add(saco);
    // rédeas e renas (duas parelhas + a da frente)
    const renas = [], posR = [[1.35, 0.25], [1.35, -0.25], [2.15, 0.25], [2.15, -0.25], [2.95, 0]];
    posR.forEach(([x, z], i) => { const r = new THREE.Group(); r.position.set(x, 0.55, z); conj.add(r);
      const c = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.4, 3, 8), marrom)); c.rotation.z = Math.PI / 2; r.add(c);
      const pesc = caixa(r, marrom, 0.28, 0.18, 0, 0.1, 0.3, 0.1); pesc.rotation.z = -0.5;
      const cabeca = caixa(r, marrom, 0.4, 0.34, 0, 0.22, 0.11, 0.11);
      const nariz = new THREE.Mesh(new THREE.SphereGeometry(i === 4 ? 0.04 : 0.025, 8, 6), i === 4 ? brilho('#ff2a1a') : new THREE.MeshStandardMaterial({ color: '#1a1210' })); nariz.position.set(0.52, 0.34, 0); r.add(nariz);
      for (const sz of [-1, 1]) { const ch = caixa(r, chifre, 0.34, 0.48, sz * 0.05, 0.02, 0.18, 0.02); ch.rotation.x = sz * 0.4; const ch2 = caixa(r, chifre, 0.38, 0.52, sz * 0.09, 0.08, 0.02, 0.02); ch2.rotation.y = sz * 0.3; }
      const pernas = []; for (const [dx, dz] of [[0.2, 0.07], [0.2, -0.07], [-0.2, 0.07], [-0.2, -0.07]]) { const pv = new THREE.Group(); pv.position.set(dx, -0.05, dz); r.add(pv); const p = caixa(pv, marrom, 0, -0.17, 0, 0.04, 0.34, 0.04); pernas.push(pv); }
      renas.push({ r, pernas, f: i * 0.7 }); });
    const redea = ouro; caixa(conj, redea, 1.55, 0.62, 0, 2.0, 0.012, 0.012).rotation.z = 0.04;
    const luzNariz = new THREE.PointLight('#ff3a20', 0.6 * ctx.multLuz, 2, 2); luzNariz.position.set(3.5, 0.9, 0); conj.add(luzNariz);
    // rastro de brilho
    const T = texturas(), rastro = []; for (let i = 0; i < 26; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.floco, color: '#ffe7a8', transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 })); m.renderOrder = 8; g.add(m); rastro.push(m); }
    const lugar = (t) => { const a = (t / P) * Math.PI * 2 + (s.fase ?? 0); return [cx + Math.cos(a) * R, cy + 0.5 * Math.sin(t * 0.9) + 0.4 * Math.sin(a * 2), cz + Math.sin(a) * R * (s.achatar ?? 1), a]; };
    return { obj: g, props: {}, tick(t) {
      const [x, y, z, a] = lugar(t); conj.position.set(x, y, z); conj.rotation.set(0, -(a + Math.PI / 2) * (s.sentido ?? 1) + Math.PI * 0, 0.12 * Math.sin(t * 0.9 + 1) + 0.15);
      const [x2, , z2] = lugar(t + 0.05); conj.rotation.y = Math.atan2(-(z2 - z), x2 - x);
      for (const { r, pernas, f } of renas) { r.position.y = 0.55 + 0.05 * Math.sin(t * 8 + f); pernas.forEach((pv, k) => { pv.rotation.z = 0.7 * Math.sin(t * 8 + f + (k < 2 ? 0 : Math.PI)); }); }
      rastro.forEach((m, i) => { const [rx, ry, rz] = lugar(t - 0.06 * (i + 1)); m.position.set(rx + Math.sin(i * 7.1) * 0.15, ry + 0.3 + Math.cos(i * 3.3) * 0.12, rz + Math.sin(i * 2.7) * 0.15); const sc = 0.22 * (1 - i / rastro.length) * (0.7 + 0.3 * Math.sin(t * 9 + i)); m.scale.set(sc, sc, 1); m.material.opacity = 0.9 * (1 - i / rastro.length); });
    } };
  },

  // Peixes nadando no corte do lago (face +x): silhuetas finas rente à face. s.n · s.z [z0, z1] · s.y [y0, y1]
  nat_peixes(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 107), [z0, z1] = s.z ?? [6.9, 9.3], [y0, y1] = s.y ?? [2.1, 2.75], X = s.x ?? 10.012, pe = [];
    const forma = new THREE.Shape(); forma.moveTo(0.16, 0); forma.quadraticCurveTo(0.06, 0.07, -0.08, 0.02); forma.lineTo(-0.16, 0.06); forma.lineTo(-0.14, 0); forma.lineTo(-0.16, -0.06); forma.lineTo(-0.08, -0.02); forma.quadraticCurveTo(0.06, -0.07, 0.16, 0);
    const geo = new THREE.ShapeGeometry(forma);
    for (let i = 0; i < (s.n ?? 6); i++) { const cor = ['#d87a2a', '#c9c2a8', '#d14a2a', '#7a8a8a'][i % 4], m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.5, metalness: 0.2, emissive: cor, emissiveIntensity: 0.4 }));
      m.rotation.y = Math.PI / 2; const piv = new THREE.Group(); piv.add(m); g.add(piv); const k = 0.7 + r() * 0.6; m.scale.setScalar(k);
      pe.push({ piv, m, z: z0 + r() * (z1 - z0), y: y0 + r() * (y1 - y0), v: 0.15 + r() * 0.2, f: r() * 6.3 }); }
    const W = z1 - z0;
    return { obj: g, props: {}, tick(t) { for (const p of pe) { const u = ((p.z - z0 + t * p.v) % (2 * W) + 2 * W) % (2 * W), ida = u < W, z = ida ? z0 + u : z1 - (u - W);
      p.piv.position.set(X, p.y + 0.06 * Math.sin(t * 0.7 + p.f), z); p.m.scale.x = Math.abs(p.m.scale.x) * (ida ? -1 : 1); p.m.rotation.z = 0.08 * Math.sin(t * 6 + p.f); } } };
  },

  // Move atores em círculo (patinação no gelo) ou ida-e-volta. s.atores [{id, centro [x,z], raio, periodo, fase, sentido, y}]
  nat_patinar(ctx, s) {
    return { obj: new THREE.Object3D(), props: {}, tick(t) {
      for (const a of s.atores ?? []) { const e = ctx.entidades[a.id]; if (!e) continue; const sen = a.sentido ?? 1, ang = sen * (t / (a.periodo ?? 12)) * Math.PI * 2 + (a.fase ?? 0), [cx, cz] = a.centro, R = a.raio ?? 1;
        e.obj.position.set(cx + Math.cos(ang) * R * (a.alongar ?? 1), a.y ?? CHAO, cz + Math.sin(ang) * R); e.obj.rotation.set(0, -ang + (sen > 0 ? 0 : Math.PI), -sen * 0.12); }
    } };
  },
  // Terreno grande de neve para vila contínua (bordas fora da tela). s.area [x0, x1, z0, z1] · s.trilhas [[[x, z], ...], largura]
  // · s.pracas [[x, z, raio]] (chão de pedra varrido). Topo em CHAO, como o bloco.
  nat_terreno(ctx, s) {
    const [x0, x1, z0, z1] = s.area ?? [-10, 70, -10, 50], W = x1 - x0, D = z1 - z0, S = Math.min(40, 4096 / Math.max(W, D));
    const X = (x) => (x - x0) * S, Z = (z) => (z - z0) * S;
    const mapa = tex(Math.round(W * S), Math.round(D * S), (g, w, h) => {
      const r = rng(s.seed ?? 120); g.fillStyle = s.cor ?? '#e3eaf4'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < W * D * 0.9; i++) { const x = r() * w, y = r() * h, e = S * (0.4 + r() * 2.2); g.fillStyle = r() < 0.55 ? `rgba(150,170,205,${0.05 + r() * 0.08})` : `rgba(255,255,255,${0.08 + r() * 0.12})`; g.beginPath(); g.ellipse(x, y, e, e * (0.35 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
      for (const [x, z, R] of s.pracas ?? []) { g.fillStyle = '#9d948c'; g.beginPath(); g.arc(X(x), Z(z), R * S, 0, 7); g.fill();
        for (let i = 0; i < R * R * 30; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * R * 0.97; g.fillStyle = r() < 0.5 ? '#877d75' : '#b2a9a0'; g.fillRect(X(x + Math.cos(a) * d), Z(z + Math.sin(a) * d), S * 0.32, S * 0.22); }
        g.strokeStyle = 'rgba(240,245,252,0.85)'; g.lineWidth = S * 0.35; g.beginPath(); g.arc(X(x), Z(z), R * S, 0, 7); g.stroke(); }
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [pts, lw = 1.4] of s.trilhas ?? []) for (const [k, cor] of [[1.45, 'rgba(160,168,186,0.45)'], [1.0, 'rgba(150,128,108,0.85)'], [0.55, 'rgba(172,150,128,0.7)']]) {
        g.strokeStyle = cor; g.lineWidth = lw * k * S; g.beginPath(); g.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const [x, z] of pts.slice(1)) g.lineTo(X(x), Z(z)); g.stroke(); }
      for (const [pts, lw = 1.4] of s.trilhas ?? []) for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], n = Math.hypot(bx - ax, bz - az) * 3;
        for (let i = 0; i < n; i++) { const u = r(), x = ax + (bx - ax) * u + (r() - 0.5) * lw * 0.8, z = az + (bz - az) * u + (r() - 0.5) * lw * 0.8; g.fillStyle = r() < 0.5 ? 'rgba(235,240,248,0.8)' : 'rgba(110,92,78,0.5)'; g.fillRect(X(x), Z(z), S * 0.18, S * 0.14); } }
    }, false);
    const geo = new THREE.PlaneGeometry(W, D); geo.rotateX(-Math.PI / 2);
    const m = sombra(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.88 })), false, true); m.position.set((x0 + x1) / 2, CHAO, (z0 + z1) / 2);
    return { obj: m, props: {} };
  },

  // Barraca de feira de Natal: balcão de madeira, toldo listrado com neve, varal de lâmpadas e mercadoria colorida. Fachada para +z.
  // s.em [x, z] · s.cor (listra do toldo) · s.largura · s.seed
  nat_barraca(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 130), [cx, cz] = s.em ?? [0, 0], L = s.largura ?? 2.0, F = 1.1;
    g.position.set(cx, CHAO, cz);
    const mad = new THREE.MeshStandardMaterial({ map: T.madeira, roughness: 0.9 }), escuro = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.9 });
    caixa(g, mad, 0, 0.45, 0.15, L, 0.9, 0.5); caixa(g, escuro, 0, 0.92, 0.18, L + 0.1, 0.06, 0.6); caixa(g, mad, 0, 0.9, -F / 2 + 0.05, L, 1.8, 0.1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) caixa(g, escuro, sx * (L / 2 - 0.04), 1.05, sz * (F / 2 - 0.04), 0.07, 2.1, 0.07);
    const list = tex(64, 8, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f2ede2' : (s.cor ?? '#b3191f'); c.fillRect(i * 8, 0, 8, h); } }, false);
    list.magFilter = THREE.NearestFilter; const toldoM = new THREE.MeshStandardMaterial({ map: list, roughness: 0.8, side: THREE.DoubleSide });
    const toldo = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.05, F + 0.5), [escuro, escuro, toldoM, toldoM, toldoM, toldoM])); toldo.position.set(0, 2.15, 0.12); toldo.rotation.x = 0.22; g.add(toldo);
    const nv = sombra(new THREE.Mesh(new RoundedBoxGeometry(L + 0.25, 0.12, F + 0.4, 1, 0.05), neveMat())); nv.position.set(0, 2.23, 0.1); nv.rotation.x = 0.22; g.add(nv);
    const aba = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.22, 0.03), toldoM)); aba.position.set(0, 1.97, F / 2 + 0.42); g.add(aba);
    const cores = ['#b3191f', '#1f5a34', '#e8c24a', '#2c5aa8', '#e8e2d0', '#d86a1c'];
    for (let i = 0; i < Math.round(L * 4); i++) { const w = 0.14 + r() * 0.12; caixa(g, new THREE.MeshStandardMaterial({ color: cores[Math.floor(r() * cores.length)], roughness: 0.6 }), -L / 2 + 0.15 + r() * (L - 0.3), 0.95 + w / 2, 0.05 + r() * 0.25, w, w, w); }
    const pisca = piscaPisca(s.seed ?? 131); for (let k = 0; k <= 10; k++) { const u = k / 10; pisca.lampada(g, -L / 2 - 0.1 + u * (L + 0.2), 1.84 - 0.08 * Math.sin(u * Math.PI), F / 2 + 0.44, 0.04); }
    const luz = new THREE.PointLight('#ffb060', 1.6 * ctx.multLuz, 3.2, 2); luz.position.set(0, 1.5, 0.9); g.add(luz);
    return { obj: g, props: {}, tick(t) { pisca.tick(t); } };
  },
};
