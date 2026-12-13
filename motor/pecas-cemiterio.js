// Cemitério da capela em diorama, à noite (Claude, 04/12/2026): bloco de terra cortado (corte frontal mostra um caixão
// enterrado sob a cova fresca; corte lateral mostra ossos), capela caiada com porta entreaberta e luz de vela, túmulos
// tortos, árvore seca, lampião que falha, gradil com portão rangendo, neblina rasteira e um vulto que aparece nos apagões.
// Coordenadas: bloco em x 0..10, z 0..10, terra de y 0 a 3 (topo y = 3). Peças "cem_*".
// cem_bloco · cem_grama · cem_muro · cem_gradil · cem_capela · cem_tumulos · cem_arvore · cem_lampiao · cem_velas
// cem_cova · cem_nevoa · cem_aparicao
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';
import { aplicarFerroFundido } from './glsl-ferro-fundido.js';
// s.ferro_fundido: true ou {escala, ferrugem, relevo}; {plano: true} = controle liso com a cor/brilho médios do ferro fundido
const ff = (m, o) => { if (!o) return m; if (o.plano) { m.color.setRGB(0.09, 0.092, 0.096, THREE.LinearSRGBColorSpace); m.metalness = 0.48; m.roughness = 0.76; return m; }
  return aplicarFerroFundido(m, o === true ? {} : o); };

const TOPO = 3;
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function tex(w, h, pintar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const linhaTorta = (g, r, x, y, passos, dx, dy) => { g.beginPath(); g.moveTo(x, y); for (let k = 0; k < passos; k++) { x += (r() - 0.5) * dx; y += dy * (0.5 + r()); g.lineTo(x, y); } g.stroke(); };

// apagões do lampião: [t0, t1] em segundos (cena define); usado pelo lampião e pela aparição
let APAGOES = [];
const apagado = (t) => APAGOES.some(([a, b]) => t >= a && t <= b);

// ---------- texturas ----------
let TX = null;
function texturas() {
  if (TX) return TX;
  // pedra escura de granito com líquen (muros, lápides)
  const pedra = tex(512, 512, (g, W, H) => {
    const r = rng(41); g.fillStyle = '#77787a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { const x = r() * W, y = r() * H, s = 2 + r() * 22; g.fillStyle = r() < 0.5 ? `rgba(40,42,46,${0.06 + r() * 0.14})` : `rgba(170,170,165,${0.05 + r() * 0.1})`; g.beginPath(); g.ellipse(x, y, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, l = 40 + r() * 160; const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(25,25,22,${0.25 + r() * 0.25})`); gr.addColorStop(1, 'rgba(25,25,22,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 7, l); }
    for (let i = 0; i < 120; i++) { const cx = r() * W, cy = r() * H, n = 6 + r() * 20; for (let k = 0; k < n; k++) { g.fillStyle = r() < 0.6 ? `rgba(120,130,80,${0.35 + r() * 0.3})` : `rgba(170,165,110,${0.3 + r() * 0.3})`; g.beginPath(); g.arc(cx + (r() - 0.5) * 30, cy + (r() - 0.5) * 30, 1 + r() * 5, 0, 7); g.fill(); } }
    for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(20,20,20,${0.35 + r() * 0.3})`; g.lineWidth = 1 + r() * 1.5; linhaTorta(g, r, r() * W, r() * H, 5, 40, 12); }
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(15,15,15,${0.2 + r() * 0.4})`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  });
  // cal suja (capela, jazigo)
  const cal = tex(512, 512, (g, W, H) => {
    const r = rng(42); g.fillStyle = '#b3ad9e'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { const x = r() * W, y = r() * H, s = 4 + r() * 40; g.fillStyle = r() < 0.6 ? `rgba(120,112,95,${0.04 + r() * 0.1})` : `rgba(235,232,222,${0.05 + r() * 0.1})`; g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 70; i++) { const x = r() * W, l = 80 + r() * 300; const gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, `rgba(60,58,45,${0.3 + r() * 0.3})`); gr.addColorStop(1, 'rgba(60,58,45,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 14, l); } // escorrido do telhado
    { const gr = g.createLinearGradient(0, H * 0.7, 0, H); gr.addColorStop(0, 'rgba(70,75,50,0)'); gr.addColorStop(1, 'rgba(70,75,50,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); } // umidade de baixo
    for (let i = 0; i < 7; i++) { const x = r() * W, y = H * (0.3 + r() * 0.65), s = 18 + r() * 40; g.fillStyle = `rgba(120,84,60,${0.55 + r() * 0.25})`; g.beginPath(); // reboco caído: placa irregular com tijolo aparente
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, rr = s * (0.5 + r() * 0.7); k ? g.lineTo(x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr * 0.8) : g.moveTo(x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr * 0.8); } g.fill();
      g.strokeStyle = 'rgba(60,40,28,0.6)'; g.lineWidth = 1; for (let yy = y - s * 0.6; yy < y + s * 0.6; yy += 9) { g.beginPath(); g.moveTo(x - s, yy); g.lineTo(x + s, yy); g.stroke(); } }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(40,36,30,0.5)'; g.lineWidth = 1; linhaTorta(g, r, r() * W, r() * H, 6, 30, 14); }
  });
  const telha = tex(256, 256, (g, W, H) => {
    const r = rng(43); g.fillStyle = '#5b3326'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < W; x += 32) {
      const v = 0.75 + r() * 0.35; g.fillStyle = `rgb(${120 * v},${62 * v},${44 * v})`; g.fillRect(x + 1, y + 1, 30, 30);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 1, y + 26, 30, 5); if (r() < 0.3) { g.fillStyle = `rgba(60,70,40,${0.5})`; g.fillRect(x + 3, y + 18, 10 + r() * 16, 8); } }
  });
  // topo: grama escura e seca, terra, folhas, caminho de terra do portão até a capela
  const topo = tex(2048, 2048, (g, W, H) => {
    const r = rng(44), S = W / 10; g.fillStyle = '#2c3322'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const x = r() * W, y = r() * H, s = 6 + r() * 60, q = r(); g.fillStyle = q < 0.4 ? `rgba(70,62,40,${0.15 + r() * 0.2})` : q < 0.75 ? `rgba(55,70,40,${0.15 + r() * 0.2})` : `rgba(25,28,20,${0.2 + r() * 0.2})`; g.beginPath(); g.ellipse(x, y, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
    // caminho: portão (x 10, z 5.3) → porta da capela (x 2.6, z 4.4)
    g.lineCap = 'round'; const cam = [[10.2, 5.3], [8.4, 5.6], [6.4, 5.0], [4.4, 4.7], [2.6, 4.3], [2.6, 3.9]];
    for (const [lw, cor] of [[1.25, 'rgba(70,58,40,0.75)'], [0.95, 'rgba(92,78,56,0.9)'], [0.55, 'rgba(105,90,66,0.7)']]) {
      g.strokeStyle = cor; g.lineWidth = lw * S; g.beginPath(); g.moveTo(cam[0][0] * S, cam[0][1] * S); for (const [x, z] of cam.slice(1)) g.lineTo(x * S, z * S); g.stroke(); }
    for (let i = 0; i < 2200; i++) { const k = Math.floor(r() * (cam.length - 1)), u = r(), x = (cam[k][0] + (cam[k + 1][0] - cam[k][0]) * u + (r() - 0.5) * 0.9) * S, y = (cam[k][1] + (cam[k + 1][1] - cam[k][1]) * u + (r() - 0.5) * 0.9) * S;
      g.fillStyle = r() < 0.5 ? `rgba(40,32,22,${0.3 + r() * 0.4})` : `rgba(140,125,95,${0.2 + r() * 0.4})`; g.beginPath(); g.ellipse(x, y, 2 + r() * 7, 2 + r() * 5, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, a = r() * 6.3, l = 6 + r() * 10; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = r() < 0.5 ? `rgba(110,70,35,${0.5 + r() * 0.4})` : `rgba(80,60,30,${0.5 + r() * 0.4})`; g.beginPath(); g.ellipse(0, 0, l, l * 0.45, 0, 0, 7); g.fill(); g.restore(); } // folhas secas
    for (let i = 0; i < 30000; i++) { g.fillStyle = r() < 0.5 ? `rgba(90,105,60,${r() * 0.3})` : `rgba(12,14,10,${r() * 0.4})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  }, false);
  // corte do terreno: grama em cima, húmus, terra, argila, pedras, raízes; s.cova (caixão) e s.ossos opcionais
  const corte = (seed, { cova, ossos } = {}) => tex(2048, 614, (g, W, H) => {
    const r = rng(seed), sx = W / 10, sy = H / TOPO, Y = (y) => (TOPO - y) * sy;
    const faixa = (y0, y1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, Y(y0)); for (let x = 0; x <= W; x += 32) g.lineTo(x, Y(y0) + Math.sin(x * 0.01 + seed) * 6 + (r() - 0.5) * 5); g.lineTo(W, Y(y1)); g.lineTo(0, Y(y1)); g.fill(); };
    faixa(3, 0, '#3e2c1f'); faixa(2.55, 0, '#4d3726'); faixa(1.7, 0, '#6a4a2e'); faixa(0.9, 0, '#7d5636'); faixa(0.35, 0, '#5d4535');
    for (let i = 0; i < 2600; i++) { const x = r() * W, y = r() * H, s = 2 + r() * 18; g.fillStyle = r() < 0.5 ? `rgba(25,18,12,${0.1 + r() * 0.2})` : `rgba(150,115,80,${0.06 + r() * 0.12})`; g.beginPath(); g.ellipse(x, y, s, s * (0.4 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    if (cova) { // terra remexida da cova: coluna mais clara e solta do topo até o caixão
      const [x0, x1, yb] = cova; g.fillStyle = 'rgba(120,92,62,0.55)'; g.beginPath(); g.moveTo(x0 * sx - 20, Y(TOPO)); g.lineTo(x1 * sx + 20, Y(TOPO)); g.lineTo(x1 * sx + 8, Y(yb)); g.lineTo(x0 * sx - 8, Y(yb)); g.fill();
      for (let i = 0; i < 500; i++) { const x = (x0 + r() * (x1 - x0)) * sx, y = Y(yb + r() * (TOPO - yb)); g.fillStyle = r() < 0.5 ? `rgba(40,28,18,${0.3 + r() * 0.4})` : `rgba(165,130,90,${0.3 + r() * 0.3})`; g.beginPath(); g.ellipse(x, y, 3 + r() * 9, 2 + r() * 6, r() * 3, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(10,6,4,0.85)'; g.fillRect(x0 * sx - 10, Y(yb + 0.78), (x1 - x0) * sx + 20, 0.86 * sy); // vão escuro em volta do caixão
    }
    for (let i = 0; i < 160; i++) { const x = r() * W, y = Y(r() * 2.6), s = 5 + r() * 26, v = 70 + r() * 70; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.9})`; g.beginPath(); g.ellipse(x, y, s, s * (0.5 + r() * 0.4), r() * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 2, y + s * 0.3, s, s * 0.3, 0, 0, 3.1); g.fill(); } // pedras
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${45 + r() * 30},${30 + r() * 20},${18},${0.7 + r() * 0.3})`; g.lineWidth = 1 + r() * 5; linhaTorta(g, r, r() * W, Y(3) + r() * 20, 8 + r() * 10, 50, 10 + r() * 14); } // raízes
    if (ossos) for (const [x, y, esc, ang] of ossos) { // ossos e crânio na terra
      g.save(); g.translate(x * sx, Y(y)); g.rotate(ang); g.scale(esc, esc); g.fillStyle = '#cfc6ad'; g.strokeStyle = 'rgba(60,50,35,0.8)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, 0, 34, 30, 0, 0, 7); g.fill(); g.stroke(); g.fillRect(-18, 18, 36, 18); g.strokeRect(-18, 18, 36, 18);
      g.fillStyle = '#1a120c'; g.beginPath(); g.ellipse(-12, 2, 9, 10, 0, 0, 7); g.ellipse(12, 2, 9, 10, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, 10); g.lineTo(-4, 18); g.lineTo(4, 18); g.fill();
      for (let k = -14; k <= 14; k += 7) g.fillRect(k - 1, 22, 2, 12);
      g.fillStyle = '#c4baa0'; for (let k = 0; k < 3; k++) { g.save(); g.translate(60 + k * 30, 30 + k * 6); g.rotate(0.4 + k * 0.5); g.fillRect(-40, -4, 80, 8); g.beginPath(); g.arc(-40, 0, 7, 0, 7); g.arc(40, 0, 7, 0, 7); g.fill(); g.restore(); }
      g.restore(); }
    { const gr = g.createLinearGradient(0, 0, 0, 26); gr.addColorStop(0, '#26301c'); gr.addColorStop(1, 'rgba(38,48,28,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 26); } // borda de grama
  }, false);
  const casca = tex(256, 512, (c, W, H) => { const r = rng(45); c.fillStyle = '#2b2622'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(${90 + r() * 40},${85 + r() * 30},${78},${0.1 + r() * 0.2})`; c.beginPath(); c.ellipse(r() * W, r() * H, 2 + r() * 6, 8 + r() * 30, 0, 0, 7); c.fill(); }
    for (let i = 0; i < 70; i++) { let x = r() * W, y = -10; c.strokeStyle = `rgba(8,6,5,${0.5 + r() * 0.4})`; c.lineWidth = 1 + r() * 3; c.beginPath(); c.moveTo(x, y); while (y < H + 10) { y += 14 + r() * 30; x += (r() - 0.5) * 8; c.lineTo(x, y); } c.stroke(); } });
  casca.repeat.set(1, 3);
  const nevoa = tex(128, 128, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, false);
  TX = { pedra, cal, telha, topo, corte, casca, nevoa };
  return TX;
}

// bloco de pedra com quina chanfrada, UV em metros e base escurecida (mesma ideia da pedreira, sem o shader de água)
let MPEDRA = null;
function pedraMat() { if (!MPEDRA) MPEDRA = new THREE.MeshStandardMaterial({ map: texturas().pedra, roughness: 0.95, vertexColors: true }); return MPEDRA; }
function bloco(w, h, d, r, tom = 1) {
  w = Math.max(0.03, w); h = Math.max(0.03, h); d = Math.max(0.03, d);
  const raio = Math.min(0.05, Math.min(w, h, d) * 0.22);
  const geo = raio < 0.015 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, raio);
  const pos = geo.attributes.position, nrm = geo.attributes.normal, uv = geo.attributes.uv, n = pos.count, esc = 1 / 1.6, ox = r() * 5, oy = r() * 5;
  const v = (0.75 + r() * 0.35) * tom, cor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, x * esc + ox, z * esc + oy); else if (ax >= az) uv.setXY(i, z * esc + ox, y * esc + oy); else uv.setXY(i, x * esc + ox, y * esc + oy);
    const k = (0.6 + 0.4 * THREE.MathUtils.smoothstep(y, -h / 2, -h / 2 + Math.min(0.3, h * 0.6))) * v;
    cor[i * 3] = k; cor[i * 3 + 1] = k; cor[i * 3 + 2] = k * 1.02;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  return sombra(new THREE.Mesh(geo, pedraMat()));
}
const caixa = (pai, mat, x, y, z, w, h, d) => { const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); pai.add(m); return m; };
const chama = () => new THREE.MeshBasicMaterial({ color: '#ffd28a', toneMapped: false });

export const PECAS_CEMITERIO = {
  // Bloco de terra: topo com grama/caminho e quatro cortes. s.cova [x0, x1, y_base] no corte frontal; s.ossos no corte lateral (+x).
  cem_bloco(ctx, s) {
    const T = texturas(), g = new THREE.Group();
    const lado = (seed, op) => new THREE.MeshStandardMaterial({ map: T.corte(seed, op), roughness: 1 });
    const mats = [lado(51, { ossos: s.ossos ?? [] }), lado(52), new THREE.MeshStandardMaterial({ map: T.topo, roughness: 0.97 }), new THREE.MeshStandardMaterial({ color: '#1a120c' }), lado(53, { cova: s.cova }), lado(54)];
    const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(10, TOPO, 10), mats), true, true); m.position.set(5, TOPO / 2, 5); g.add(m);
    // base escura (pedestal do diorama)
    const base = sombra(new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 10.5), new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.6 })), false, true); base.position.set(5, -0.175, 5); g.add(base);
    return { obj: g, props: {} };
  },

  // Grama alta e seca em lâminas (instanciada), com vento. s.n · s.evitar [[x0,x1,z0,z1]] · s.altura
  cem_grama(ctx, s) {
    const r = rng(s.seed ?? 61), n = s.n ?? 6000, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.025, 0, 0, 0.025, 0, 0, 0, 1, 0], 3)); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide });
    const inst = sombra(new THREE.InstancedMesh(geo, mat, n), false, true);
    const ev = s.evitar ?? [], d = new THREE.Object3D(), cores = ['#4a5232', '#5e5a36', '#36402a', '#6e6440', '#2c3424'].map((c) => new THREE.Color(c)), base = [];
    let i = 0;
    while (i < n) {
      let x = 0.1 + r() * 9.8, z = 0.1 + r() * 9.8;
      if (r() < 0.35) { const e = r(); if (e < 0.25) z = 9.65 + r() * 0.33; else if (e < 0.5) x = 9.65 + r() * 0.33; else if (e < 0.75) z = 0.02 + r() * 0.3; else x = 0.02 + r() * 0.3; } // tufos na borda do corte
      if (ev.some(([a, b, c, dd]) => x > a && x < b && z > c && z < dd)) continue;
      d.position.set(x, TOPO, z); d.rotation.set((r() - 0.5) * 0.5, r() * 6.3, (r() - 0.5) * 0.5); d.scale.set(0.8 + r() * 0.6, (s.altura ?? 0.22) * (0.4 + r() * 1.2), 1);
      d.updateMatrix(); inst.setMatrixAt(i, d.matrix); inst.setColorAt(i, cores[Math.floor(r() * cores.length)]);
      base.push({ p: d.position.clone(), r: d.rotation.clone(), s: d.scale.clone(), f: r() * 6.3 }); i++;
    }
    const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    return { obj: inst, props: {}, tick(t) {
      for (let j = 0; j < base.length; j++) { const b = base[j]; e.set(b.r.x + Math.sin(t * 1.1 + b.f + b.p.x * 0.4) * 0.12, b.r.y, b.r.z + Math.sin(t * 0.8 + b.f) * 0.08); q.setFromEuler(e); m4.compose(b.p, q, b.s); inst.setMatrixAt(j, m4); }
      inst.instanceMatrix.needsUpdate = true; } };
  },

  // Muro de pedra seca: s.de [x,z] s.ate [x,z] s.altura s.espessura
  cem_muro(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 62), [ax, az] = s.de, [bx, bz] = s.ate, A = s.altura ?? 1.1, E = s.espessura ?? 0.5;
    const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax), nF = Math.max(1, Math.round(A / 0.32));
    const piv = new THREE.Group(); piv.position.set(ax, TOPO, az); piv.rotation.y = -ang; g.add(piv);
    let y = 0;
    for (let f = 0; f < nF; f++) {
      const h = A / nF * (0.85 + r() * 0.3); let a = (f % 2) * -0.25;
      while (a < L - 0.05) { let l = 0.45 + r() * 0.5; const a0 = Math.max(0, a); if (a + l > L) l = L - a; const w = (a + l) - a0;
        if (w > 0.06 && !(f === nF - 1 && r() < 0.12)) { const m = bloco(w - 0.03, h - 0.02, E - r() * 0.08, r); m.position.set(a0 + w / 2, y + h / 2, (r() - 0.5) * 0.05); m.rotation.set((r() - 0.5) * 0.04, (r() - 0.5) * 0.05, (r() - 0.5) * 0.04); piv.add(m); }
        a += l; }
      y += h;
    }
    return { obj: g, props: {} };
  },

  // Gradil de ferro com portão de duas folhas; uma folha range (balança devagar). s.x, s.z0, s.z1, s.vao [z0, z1], s.altura
  cem_gradil(ctx, s) {
    const g = new THREE.Group(), A = s.altura ?? 1.35, x = s.x ?? 9.75, ferro = ff(new THREE.MeshStandardMaterial({ color: '#1a1816', metalness: 0.6, roughness: 0.55 }), s.ferro_fundido);
    const [v0, v1] = s.vao ?? [4.6, 6.0], r = rng(s.seed ?? 63);
    const barras = (pai, z0, z1, x0 = 0) => { const n = Math.max(2, Math.round((z1 - z0) / 0.16));
      for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, h = A * (0.96 + r() * 0.04); const b = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, h, 5), ferro)); b.position.set(x0, h / 2, z); b.rotation.x = (r() - 0.5) * 0.05; pai.add(b);
        const p = sombra(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 4), ferro)); p.position.set(x0, h + 0.05, z); pai.add(p); }
      for (const y of [0.12, A * 0.88]) { const t = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, z1 - z0), ferro)); t.position.set(x0, y, (z0 + z1) / 2); pai.add(t); } };
    const fixo = new THREE.Group(); fixo.position.y = TOPO; g.add(fixo);
    barras(fixo, s.z0 ?? 0.6, v0 - 0.12, x); barras(fixo, v1 + 0.12, s.z1 ?? 9.85, x);
    for (const z of [v0 - 0.12, v1 + 0.12]) { const p = bloco(0.36, A + 0.45, 0.36, r); p.position.set(x, TOPO + (A + 0.45) / 2, z); g.add(p); const c = bloco(0.44, 0.12, 0.44, r); c.position.set(x, TOPO + A + 0.51, z); g.add(c); }
    const meio = (v1 - v0) / 2, folhas = [];
    for (const [z, sgn] of [[v0 + 0.06, 1], [v1 - 0.06, -1]]) { const piv = new THREE.Group(); piv.position.set(x, TOPO, z); g.add(piv); const f = new THREE.Group(); f.position.z = 0; piv.add(f);
      barras(f, 0, sgn * (meio - 0.04), 0); folhas.push([piv, sgn]); }
    folhas[0][0].rotation.y = -0.15; folhas[1][0].rotation.y = 0.9; // uma fechada, outra entreaberta
    return { obj: g, props: {}, tick(t) { folhas[1][0].rotation.y = 0.85 + 0.18 * Math.sin(t * 0.45) + 0.05 * Math.sin(t * 1.7); } };
  },

  // Capela caiada: fachada com frontão e cruz, porta entreaberta com luz de vela lá dentro, sineira, telhado de telha.
  // s.centro [x, z] (fachada voltada para +z) · s.largura · s.fundo · s.altura
  cem_capela(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 64);
    const [cx, cz] = s.centro ?? [2.6, 2.4], L = s.largura ?? 3.0, F = s.fundo ?? 3.4, A = s.altura ?? 2.5, P = L * 0.5;
    g.position.set(cx, TOPO, cz);
    const cal = T.cal.clone(); cal.repeat.set(1.2, 1); cal.needsUpdate = true;
    const parede = new THREE.MeshStandardMaterial({ map: cal, roughness: 0.95 }), escuro = new THREE.MeshStandardMaterial({ color: '#0d0a08', roughness: 1 });
    const madeira = new THREE.MeshStandardMaterial({ color: '#3a2a1d', roughness: 0.9 }), telhaM = new THREE.MeshStandardMaterial({ map: T.telha, roughness: 0.85 });
    // paredes (casca oca para a luz de dentro aparecer pela porta)
    const e = 0.18, fz = F / 2;
    caixa(g, parede, -L / 2 + e / 2, A / 2, 0, e, A, F); caixa(g, parede, L / 2 - e / 2, A / 2, 0, e, A, F); caixa(g, parede, 0, A / 2, -fz + e / 2, L, A, e);
    // fachada com vão da porta (0.8 x 1.6) + frontão
    const pw = 0.8, ph = 1.6;
    caixa(g, parede, -(L / 2 + pw / 2) / 2, A / 2, fz - e / 2, L / 2 - pw / 2, A, e); caixa(g, parede, (L / 2 + pw / 2) / 2, A / 2, fz - e / 2, L / 2 - pw / 2, A, e); caixa(g, parede, 0, ph + (A - ph) / 2, fz - e / 2, pw, A - ph, e);
    const tri = new THREE.Shape([new THREE.Vector2(-L / 2, 0), new THREE.Vector2(L / 2, 0), new THREE.Vector2(0, P)]);
    for (const zz of [fz - e, -fz]) { const fr = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: e, bevelEnabled: false }), parede)); fr.position.set(0, A, zz); g.add(fr); }
    caixa(g, parede, 0, A + 0.05, fz, L + 0.12, 0.1, 0.06); // cornija
    caixa(g, parede, 0, 0.06, fz + 0.25, L * 0.55, 0.12, 0.5); // degrau
    // telhado: duas águas
    const meia = Math.hypot(L / 2 + 0.2, P), ang = Math.atan2(P, L / 2 + 0.2);
    for (const sx of [-1, 1]) { const t = sombra(new THREE.Mesh(new THREE.BoxGeometry(meia, 0.1, F + 0.35), telhaM)); t.material.map.repeat.set(meia / 0.6, (F + 0.35) / 0.6);
      t.position.set(sx * (L / 4 + 0.05), A + P / 2 + 0.04, 0); t.rotation.z = -sx * ang; g.add(t); }
    // sineira no topo da fachada + cruz
    const sin = new THREE.Group(); sin.position.set(0, A + P - 0.05, fz - 0.1); g.add(sin);
    caixa(sin, parede, -0.28, 0.35, 0, 0.12, 0.7, 0.2); caixa(sin, parede, 0.28, 0.35, 0, 0.12, 0.7, 0.2); caixa(sin, parede, 0, 0.74, 0, 0.72, 0.1, 0.24);
    const sino = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.22, 10, 1, true), new THREE.MeshStandardMaterial({ color: '#4a3a22', metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide })));
    const pivS = new THREE.Group(); pivS.position.set(0, 0.68, 0); sin.add(pivS); sino.position.y = -0.14; pivS.add(sino);
    caixa(sin, madeira, 0, 1.05, 0, 0.05, 0.5, 0.05); caixa(sin, madeira, 0, 1.15, 0, 0.26, 0.05, 0.05);
    // óculo e janelas laterais escuras com grade
    const oc = new THREE.Mesh(new THREE.CircleGeometry(0.18, 18), new THREE.MeshBasicMaterial({ color: '#3a2610' })); oc.position.set(0, A + 0.45, fz + 0.005); g.add(oc);
    for (const sx of [-1, 1]) for (const zz of [-0.7, 0.7]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.75), new THREE.MeshBasicMaterial({ color: '#2a1a0c' })); j.position.set(sx * (L / 2 + 0.005), A * 0.6, zz); j.rotation.y = sx * Math.PI / 2; g.add(j);
      for (let k = -1; k <= 1; k++) caixa(g, escuro, sx * (L / 2 + 0.02), A * 0.6, zz + k * 0.12, 0.02, 0.75, 0.02); }
    // interior: altar, velas, luz quente
    caixa(g, madeira, 0, 0.45, -fz + 0.5, 1.0, 0.9, 0.5);
    caixa(g, new THREE.MeshStandardMaterial({ color: '#2a201a', roughness: 1 }), 0, 0.01, 0, L - 0.3, 0.02, F - 0.3);
    const fl = []; for (const dx of [-0.32, -0.12, 0.15, 0.34]) { const v = caixa(g, new THREE.MeshStandardMaterial({ color: '#e8e0c8' }), dx, 0.98, -fz + 0.55, 0.04, 0.16 + r() * 0.08, 0.04); v.castShadow = false;
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), chama()); c.scale.y = 1.8; c.position.set(dx, 1.1 + 0.04, -fz + 0.55); g.add(c); fl.push(c); }
    const luz = new THREE.PointLight('#ff9d4a', (s.luz ?? 5) * ctx.multLuz, 6, 2); luz.position.set(0, 1.3, -fz + 1.0); luz.castShadow = true; luz.shadow.mapSize.set(512, 512); luz.shadow.bias = -0.004; g.add(luz);
    // porta entreaberta (dobradiça à esquerda), range devagar
    const pivP = new THREE.Group(); pivP.position.set(-pw / 2, 0, fz - 0.02); g.add(pivP); caixa(pivP, madeira, pw / 2 - 0.02, ph / 2, 0, pw - 0.04, ph - 0.02, 0.05);
    for (let k = 0; k < 3; k++) caixa(pivP, escuro, pw / 2, 0.3 + k * 0.5, 0.03, pw - 0.1, 0.04, 0.01);
    return { obj: g, props: {}, tick(t) {
      pivP.rotation.y = 0.75 + 0.12 * Math.sin(t * 0.35) + 0.03 * Math.sin(t * 1.3);
      pivS.rotation.x = 0.05 * Math.sin(t * 0.9);
      const tr = 0.85 + 0.1 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 23.7) + 0.04 * Math.sin(t * 5.3);
      luz.intensity = (s.luz ?? 5) * ctx.multLuz * tr; fl.forEach((c, i) => { c.scale.set(1, 1.6 + 0.4 * Math.sin(t * 12 + i * 2), 1); });
    } };
  },

  // Túmulos: lápides arredondadas, cruzes de pedra e de ferro, montes de terra, um jazigo. s.lista [{x, z, tipo, giro, incl, monte}]
  cem_tumulos(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 65);
    const ferro = new THREE.MeshStandardMaterial({ color: '#1c1a18', metalness: 0.6, roughness: 0.6 }), terra = new THREE.MeshStandardMaterial({ color: '#3b2c1e', roughness: 1 });
    const cal = new THREE.MeshStandardMaterial({ map: T.cal, roughness: 0.95 });
    const arco = (w, h) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, h - w / 2); sh.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0); return sh; };
    for (const it of s.lista ?? []) {
      const t = new THREE.Group(); t.position.set(it.x, TOPO, it.z); t.rotation.y = THREE.MathUtils.degToRad(it.giro ?? 0); g.add(t);
      const inc = THREE.MathUtils.degToRad(it.incl ?? 0), tipo = it.tipo ?? 'lapide';
      if (it.monte !== false && tipo !== 'jazigo') { const m = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), terra)); m.scale.set(0.55, 0.22, 1.05); m.position.set(0, 0, 0.6); t.add(m);
        if (r() < 0.5) { const bd = bloco(0.75, 0.12, 1.4, r, 0.55); bd.position.set(0, 0.06, 0.65); t.add(bd); } }
      const p = new THREE.Group(); p.rotation.x = inc; p.rotation.z = (r() - 0.5) * 0.12; t.add(p);
      if (tipo === 'lapide') { const geo = new THREE.ExtrudeGeometry(arco(0.6, 0.85 + r() * 0.3), { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 });
        geo.translate(0, 0, -0.06); const m = sombra(new THREE.Mesh(geo, pedraMat())); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.7 + r() * 0.3), 3));
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.6, uv.getY(i) * 0.6); p.add(m); }
      else if (tipo === 'cruz') { const a = bloco(0.14, 1.15, 0.14, r); a.position.y = 0.57; p.add(a); const b = bloco(0.6, 0.14, 0.14, r); b.position.y = 0.82; p.add(b); const pe = bloco(0.4, 0.2, 0.3, r); pe.position.y = 0.1; p.add(pe); }
      else if (tipo === 'ferro') { caixa(p, ferro, 0, 0.55, 0, 0.05, 1.1, 0.05); caixa(p, ferro, 0, 0.82, 0, 0.5, 0.05, 0.05); const c = sombra(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 4, 14), ferro)); c.position.y = 0.82; p.add(c); }
      else if (tipo === 'quebrada') { const m = bloco(0.6, 0.5, 0.13, r); m.position.y = 0.25; p.add(m); const caco = bloco(0.5, 0.35, 0.12, r); caco.position.set(0.25, 0.06, 0.45); caco.rotation.set(-1.45, 0.4, 0.2); t.add(caco); }
      else if (tipo === 'jazigo') { const J = new THREE.Group(); t.add(J); caixa(J, cal, 0, 0.75, 0, 1.5, 1.5, 1.9); caixa(J, cal, 0, 1.55, 0, 1.7, 0.12, 2.1);
        const tri = new THREE.Shape([new THREE.Vector2(-0.85, 0), new THREE.Vector2(0.85, 0), new THREE.Vector2(0, 0.55)]);
        const fr = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 2.1, bevelEnabled: false }), cal)); fr.position.set(0, 1.61, -1.05); J.add(fr);
        caixa(J, new THREE.MeshStandardMaterial({ color: '#0b0908' }), 0, 0.6, 0.955, 0.6, 1.1, 0.02); for (let k = -2; k <= 2; k++) caixa(J, ferro, k * 0.12, 0.6, 0.97, 0.025, 1.1, 0.025);
        caixa(J, ferro, 0, 2.45, 0.95, 0.05, 0.6, 0.05); caixa(J, ferro, 0, 2.6, 0.95, 0.3, 0.05, 0.05); }
      if (it.flores) { const v = caixa(t, new THREE.MeshStandardMaterial({ color: '#5a5650', roughness: 0.9 }), 0.22, 0.1, 0.25, 0.1, 0.2, 0.1);
        for (let k = 0; k < 5; k++) { const f = sombra(new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), new THREE.MeshStandardMaterial({ color: r() < 0.5 ? '#4a1414' : '#3d2a10', flatShading: true }))); f.position.set(0.22 + (r() - 0.5) * 0.12, 0.24 + r() * 0.06, 0.25 + (r() - 0.5) * 0.1); f.rotation.z = (r() - 0.5) * 2; t.add(f); } }
    }
    return { obj: g, props: {} };
  },

  // Árvore seca retorcida (galhos recursivos em tubo). s.em [x, z] · s.altura · s.seed
  cem_arvore(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 66), T = texturas(), mat = new THREE.MeshStandardMaterial({ map: T.casca, roughness: 1 });
    const [px, pz] = s.em ?? [2, 7.5], H = s.altura ?? 4.2, pontas = [];
    const galho = (p0, dir, len, r0, nivel) => {
      const pts = [p0.clone()]; let p = p0.clone(), d = dir.clone();
      for (let k = 0; k < 4; k++) { d.add(new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.35) * 0.35, (r() - 0.5) * 0.7)).normalize(); p = p.clone().addScaledVector(d, len / 4); pts.push(p); }
      const curva = new THREE.CatmullRomCurve3(pts), SEG = 14, RAD = nivel === 0 ? 10 : 6, r1 = r0 * 0.45;
      const geo = new THREE.TubeGeometry(curva, SEG, 1, RAD, false), pos = geo.attributes.position, nrm = geo.attributes.normal;
      for (let i = 0; i < pos.count; i++) { const u = Math.floor(i / (RAD + 1)) / SEG, pc = curva.getPointAt(Math.min(1, u)), rad = (r0 + (r1 - r0) * u) * (nivel === 0 ? 1 + 0.6 * Math.pow(1 - u, 8) : 1);
        pos.setXYZ(i, pc.x + nrm.getX(i) * rad, pc.y + nrm.getY(i) * rad, pc.z + nrm.getZ(i) * rad); }
      geo.computeVertexNormals(); g.add(sombra(new THREE.Mesh(geo, mat)));
      if (nivel >= (s.niveis ?? 4)) { pontas.push(p.clone()); return; }
      const nf = nivel === 0 ? 3 : 2 + (r() < 0.4 ? 1 : 0);
      for (let k = 0; k < nf; k++) { const u = nivel === 0 ? 0.55 + k * 0.15 : 0.5 + r() * 0.5, base = curva.getPointAt(u), td = curva.getTangentAt(u);
        const nd = td.clone().add(new THREE.Vector3((r() - 0.5) * 2.2, 0.15 + r() * 0.5, (r() - 0.5) * 2.2)).normalize();
        galho(base, nd, len * (0.55 + r() * 0.2), r0 * (0.45 + 0.1 * (1 - u)), nivel + 1); }
    };
    galho(new THREE.Vector3(px, TOPO - 0.1, pz), new THREE.Vector3(0.15, 1, -0.05).normalize(), H * 0.62, s.raio ?? 0.2, 0);
    // raízes saindo do chão
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + r(), L = 0.6 + r() * 0.5; const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(px, TOPO + 0.25, pz), new THREE.Vector3(px + Math.cos(a) * L * 0.5, TOPO + 0.1, pz + Math.sin(a) * L * 0.5), new THREE.Vector3(px + Math.cos(a) * L, TOPO - 0.05, pz + Math.sin(a) * L)]);
      g.add(sombra(new THREE.Mesh(new THREE.TubeGeometry(curva, 8, 0.06, 5, false), mat))); }
    return { obj: g, props: {}, alvos: { ponta: pontas[0] } };
  },

  // Lampião de poste que falha. s.em [x, z] · s.altura · s.apagoes [[t0, t1]...] (apagões totais; fora deles, tremula)
  cem_lampiao(ctx, s) {
    const g = new THREE.Group(), [px, pz] = s.em ?? [7.6, 3.4], H = s.altura ?? 2.6;
    APAGOES = s.apagoes ?? [];
    const mad = new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 0.95 }), ferro = ff(new THREE.MeshStandardMaterial({ color: '#151412', metalness: 0.6, roughness: 0.5 }), s.ferro_fundido);
    g.position.set(px, TOPO, pz);
    caixa(g, mad, 0, H / 2, 0, 0.12, H, 0.12); caixa(g, mad, 0.28, H - 0.15, 0, 0.6, 0.08, 0.08);
    const lamp = new THREE.Group(); lamp.position.set(0.52, H - 0.5, 0); g.add(lamp);
    caixa(lamp, ferro, 0, 0.3, 0, 0.02, 0.12, 0.02);
    const vidroM = new THREE.MeshBasicMaterial({ color: '#ffcf8a', toneMapped: false });
    const vidro = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), vidroM); lamp.add(vidro);
    const teto = sombra(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 4), ferro)); teto.position.y = 0.2; teto.rotation.y = Math.PI / 4; lamp.add(teto);
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) caixa(lamp, ferro, dx * 0.1, 0, dz * 0.1, 0.02, 0.28, 0.02).castShadow = false;
    const I = (s.intensidade ?? 7) * ctx.multLuz, luz = new THREE.PointLight('#ffb466', I, s.alcance ?? 10, 2); luz.position.set(0.52, H - 0.55, 0); luz.castShadow = true; luz.shadow.mapSize.set(1024, 1024); luz.shadow.bias = -0.003; g.add(luz);
    const cor = new THREE.Color('#ffcf8a'), off = new THREE.Color('#2a1d10');
    return { obj: g, props: {}, luz, tick(t) {
      lamp.rotation.z = 0.04 * Math.sin(t * 0.8);
      let k = 0.9 + 0.06 * Math.sin(t * 13.3) + 0.04 * Math.sin(t * 31.1);
      if (Math.sin(t * 2.7) * Math.sin(t * 0.61) > 0.93) k *= 0.35; // engasgos curtos
      if (apagado(t)) { const [a, b] = APAGOES.find(([a, b]) => t >= a && t <= b), u = (t - a) / (b - a); k = (u < 0.15 || (u > 0.45 && u < 0.55)) ? 0.25 : 0.0; }
      luz.intensity = I * k; vidroM.color.copy(off).lerp(cor, Math.min(1, k * 1.1));
    } };
  },

  // Velas acesas em túmulos (chama + uma luz para o grupo). s.velas [[x, z, h]] · s.luz [x, y, z] · s.sem_chama (só cera; chama vem de chama_sprite)
  cem_velas(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 67), cera = new THREE.MeshStandardMaterial({ color: '#ddd3b8', roughness: 0.7 }), ch = [];
    for (const [x, z, h = 0.14] of s.velas ?? []) { const v = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, h, 8), cera), false, true); v.position.set(x, TOPO + h / 2, z); g.add(v);
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), chama()); c.position.set(x, TOPO + h + 0.035, z); if (!s.sem_chama) g.add(c); ch.push([c, r() * 6]); }
    const I = (s.intensidade ?? 1.6) * ctx.multLuz, luz = new THREE.PointLight('#ff9a48', I, 3.5, 2); if (s.luz) { luz.position.set(...s.luz); g.add(luz); }
    return { obj: g, props: {}, tick(t) { ch.forEach(([c, f]) => c.scale.set(1, 1.6 + 0.5 * Math.sin(t * 11 + f), 1)); luz.intensity = I * (0.85 + 0.1 * Math.sin(t * 8.7) + 0.05 * Math.sin(t * 19)); } };
  },

  // Cova fresca: monte de terra comprido + pá fincada + flores jogadas. s.em [x, z] · s.comprimento
  cem_cova(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 68), [px, pz] = s.em ?? [6.9, 8.9], C = s.comprimento ?? 2.0;
    const terra = new THREE.MeshStandardMaterial({ color: '#5a4029', roughness: 1, flatShading: true });
    const geo = new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y > 0.01) pa.setY(i, y * (0.8 + r() * 0.45)); } geo.computeVertexNormals();
    const m = sombra(new THREE.Mesh(geo, terra)); m.scale.set(C, 0.5, 1.0); m.position.set(px, TOPO, pz); g.add(m);
    for (let k = 0; k < 26; k++) { const t = sombra(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + r() * 0.07, 0), terra)); t.position.set(px + (r() - 0.5) * C * 1.2, TOPO + 0.02, pz + (r() - 0.5) * 1.1); g.add(t); }
    const pa2 = new THREE.Group(); pa2.position.set(px + C * 0.42, TOPO + 0.12, pz - 0.1); pa2.rotation.set(0.25, 0.4, -0.3); g.add(pa2);
    caixa(pa2, new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 0.9 }), 0, 0.65, 0, 0.04, 1.1, 0.04); caixa(pa2, new THREE.MeshStandardMaterial({ color: '#4a4a48', metalness: 0.7, roughness: 0.5 }), 0, 0.02, 0, 0.24, 0.3, 0.02);
    caixa(pa2, new THREE.MeshStandardMaterial({ color: '#5b4632' }), 0, 1.22, 0, 0.18, 0.04, 0.04);
    const cruz = new THREE.Group(); cruz.position.set(px - C * 0.5 - 0.05, TOPO, pz); cruz.rotation.z = 0.08; g.add(cruz);
    const mad = new THREE.MeshStandardMaterial({ color: '#6b5236', roughness: 0.95 }); caixa(cruz, mad, 0, 0.45, 0, 0.06, 0.9, 0.04); caixa(cruz, mad, 0, 0.66, 0, 0.36, 0.06, 0.04);
    return { obj: g, props: {} };
  },

  // Caixão no corte frontal: rente à face z = s.z, com tampa deslocada (fresta escura). s.x0, s.x1, s.y
  cem_caixao(ctx, s) {
    const g = new THREE.Group(), x0 = s.x0 ?? 5.9, x1 = s.x1 ?? 7.9, y = s.y ?? 0.6, z = s.z ?? 10, L = x1 - x0;
    const mad = new THREE.MeshStandardMaterial({ color: '#3b281a', roughness: 0.85 }), alca = new THREE.MeshStandardMaterial({ color: '#7a6a4a', metalness: 0.7, roughness: 0.4 });
    const perfil = new THREE.Shape(); perfil.moveTo(0, 0); perfil.lineTo(L, 0); perfil.lineTo(L - 0.02, 0.42); perfil.lineTo(0.02, 0.42); perfil.lineTo(0, 0);
    const corpo = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(perfil, { depth: 0.55, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), mad));
    corpo.position.set(x0, y, z - 0.55 + 0.02); g.add(corpo);
    const tampa = sombra(new THREE.Mesh(new THREE.BoxGeometry(L + 0.04, 0.08, 0.6), mad)); tampa.position.set(x0 + L / 2 + 0.12, y + 0.5, z - 0.28); tampa.rotation.z = -0.05; g.add(tampa);
    const fresta = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.8, 0.05), new THREE.MeshBasicMaterial({ color: '#050302' })); fresta.position.set(x0 + L * 0.45, y + 0.445, z + 0.021); g.add(fresta);
    for (const u of [0.22, 0.5, 0.78]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 4, 10, Math.PI), alca); a.rotation.z = Math.PI; a.position.set(x0 + L * u, y + 0.24, z + 0.035); g.add(a); }
    // dedos ossudos saindo pela fresta
    const osso = new THREE.MeshStandardMaterial({ color: '#cbbf9f', roughness: 0.7 });
    for (let k = 0; k < 4; k++) { const d = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.09, 2, 5), osso)); d.position.set(x0 + L * 0.72 + k * 0.035, y + 0.47, z - 0.02); d.rotation.set(0.6, 0, (k - 1.5) * 0.15); g.add(d); }
    return { obj: g, props: {} };
  },

  // Neblina rasteira: sprites grandes e baixos derivando sobre o topo (s.area [x0, x1, z0, z1]), voltam pelo outro lado.
  cem_nevoa(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 69), [x0, x1, z0, z1] = s.area ?? [0.3, 9.7, 0.3, 9.7], n = s.n ?? 46, sp = [];
    for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.nevoa, color: s.cor ?? '#aab4c6', transparent: true, opacity: (s.opacidade ?? 0.16) * (0.6 + r() * 0.6), depthWrite: false, fog: false }));
      const sc = (1.6 + r() * 1.6) * (s.escala ?? 1); m.scale.set(sc * 1.7, sc * 0.55, 1); m.renderOrder = 5; g.add(m);
      sp.push({ m, x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), y: TOPO + 0.15 + r() * (s.altura ?? 0.5), v: 0.08 + r() * 0.1, f: r() * 6 }); }
    const W = x1 - x0;
    return { obj: g, props: {}, tick(t) { for (const p of sp) { const x = x0 + ((p.x - x0 + t * p.v) % W + W) % W; p.m.position.set(x, p.y + 0.05 * Math.sin(t * 0.5 + p.f), p.z + 0.2 * Math.sin(t * 0.2 + p.f));
      const borda = Math.min(x - x0, x1 - x) / 1.2; p.m.material.opacity = (s.opacidade ?? 0.16) * Math.min(1, borda) * (0.75 + 0.25 * Math.sin(t * 0.3 + p.f)); } } };
  },

  // Aparição: move um ator (s.ator) entre posições; ele só existe nas janelas s.janelas [[t0, t1, [x, y, z], rotY]].
  // Entra e sai em tremulação rápida (como interferência), de preferência dentro de um apagão do lampião.
  cem_aparicao(ctx, s) {
    const obj = new THREE.Object3D();
    return { obj, props: {}, tick(t) {
      const ator = ctx.entidades[s.ator]; if (!ator) return;
      const j = (s.janelas ?? []).find(([a, b]) => t >= a && t <= b);
      if (!j) { ator.obj.visible = false; return; }
      const [a, b, p, ry] = j; ator.obj.position.set(...p); ator.obj.scale.set(s.magro ?? 0.8, 1, s.magro ?? 0.8); ator.obj.rotation.y = THREE.MathUtils.degToRad(ry ?? 0);
      const borda = Math.min(t - a, b - t); ator.obj.visible = borda > 0.35 || Math.sin(t * 60) > 0;
    } };
  },
};

// usado por pecas-ronda.js (interior da capela, Short "A ronda")
export { texturas as texturasCemiterio, caixa as caixaCemiterio, chama as chamaCemiterio, bloco as blocoCemiterio };
