// Terminal na mata (Claude, 04/12/2026) — reconstrução do clima de uma cena de Eddie Lee (post do @threejs, 04/12):
// canto industrial tomado pelo mato, visto em isométrico, menina num terminal CRT, feixe de sol de dia. Peças próprias.
// Eixos da cena: +x sobe para a direita na tela, +z desce para a direita (câmera em (-1, k, 1) olhando a origem).
// tm_base · tm_parede (chapa enferrujada, ao longo de x) · tm_trelica (treliça + tela + mato atrás, ao longo de z)
// tm_trilho · tm_capim (zonas, vento) · tm_terminal (CRT com tela animada) · tm_torre · tm_caixa · tm_cabos
// tm_folhas (massa de folhas) · tm_poeira (pólen no feixe) · tm_mochila. Robô: rb_robo (Codex, pecas-robo.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sombra = (m, c = true, r = true) => { m.traverse?.((o) => { if (o.isMesh) { o.castShadow = c; o.receiveShadow = r; } }); return m; };
const TM = { t: { value: 0 } };
function tex(w, h, pintar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
function caixa(w, h, d, mat, r = 0.02) { return new THREE.Mesh(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), mat); }
function hval(x, y, s) { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
function ruido(x, y, s = 0) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hval(ix, iy, s), b = hval(ix + 1, iy, s), c = hval(ix, iy + 1, s), d = hval(ix + 1, iy + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y, s) => 0.55 * ruido(x, y, s) + 0.3 * ruido(x * 2.1, y * 2.1, s + 3) + 0.15 * ruido(x * 4.3, y * 4.3, s + 7);

let TX = null;
function texturas() {
  if (TX) return TX;
  // chão: terra escura, musgo e cascalho
  const chao = tex(512, 512, (g, W, H) => { const r = rng(3); g.fillStyle = '#4a4232'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.45 ? `rgba(70,84,44,${0.3 + r() * 0.4})` : v < 0.8 ? `rgba(98,86,62,${0.3 + r() * 0.4})` : `rgba(150,140,120,${0.3 + r() * 0.5})`;
      g.beginPath(); g.ellipse(r() * W, r() * H, 1 + r() * 6, 1 + r() * 4, r() * 3, 0, 7); g.fill(); } });
  // chapa ondulada enferrujada (cinza-esverdeado com escorridos de ferrugem)
  const chapa = tex(512, 512, (g, W, H) => { const r = rng(5); g.fillStyle = '#5d6458'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 16) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + 10, 0, 6, H); g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 2, 0, 4, H); }
    for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H * 0.6, L = 60 + r() * 260, w = 3 + r() * 14;
      const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(120,58,26,0.75)'); gr.addColorStop(1, 'rgba(120,58,26,0)'); g.fillStyle = gr; g.fillRect(x, y, w, L); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${90 + r() * 60 | 0},${50 + r() * 30 | 0},20,${r() * 0.4})`; g.fillRect(r() * W, r() * H, 2 + r() * 8, 2 + r() * 8); } });
  const ferrugem = tex(256, 256, (g, W, H) => { const r = rng(7); g.fillStyle = '#6a3a22'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(40,24,16,${r() * 0.5})` : `rgba(150,82,40,${r() * 0.5})`; g.fillRect(r() * W, r() * H, 2 + r() * 10, 2 + r() * 6); } });
  // tela de alambrado (losangos, alpha)
  const tela = tex(128, 128, (g, W, H) => { g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(150,160,150,0.9)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W / 2, 0); g.lineTo(W, H / 2); g.lineTo(W / 2, H); g.closePath(); g.stroke(); });
  // folha (alpha): elipse pontuda com nervura
  const folha = tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(32, 3); g.quadraticCurveTo(60, 30, 32, 61); g.quadraticCurveTo(4, 30, 32, 3); g.fill();
    g.strokeStyle = 'rgba(120,120,120,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 6); g.lineTo(32, 58); g.stroke(); }, false);
  // plástico bege envelhecido
  const bege = tex(256, 256, (g, W, H) => { const r = rng(9); g.fillStyle = '#cfc6ae'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${90 + r() * 40 | 0},${80 + r() * 30 | 0},50,${r() * 0.18})`; g.fillRect(r() * W, r() * H, 1 + r() * 12, 1 + r() * 12); }
    const gr = g.createLinearGradient(0, H * 0.6, 0, H); gr.addColorStop(0, 'rgba(70,60,40,0)'); gr.addColorStop(1, 'rgba(70,60,40,0.45)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
  const grelha = tex(128, 128, (g, W, H) => { g.fillStyle = '#c9c0a8'; g.fillRect(0, 0, W, H); g.fillStyle = '#4a4436'; for (let y = 6; y < H; y += 12) g.fillRect(8, y, W - 16, 5); });
  const ponto = tex(64, 64, (g) => { const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.3, 'rgba(255,250,220,0.5)'); rg.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); }, false);
  return (TX = { chao, chapa, ferrugem, tela, folha, bege, grelha, ponto });
}

// Folhas em instâncias (quads com alpha) espalhadas em volumes [cx,cy,cz,rx,ry,rz]; cores sorteadas da paleta.
function massaFolhas(volumes, n, tam, paleta, seed, { lado = THREE.DoubleSide, vento = 0 } = {}) {
  const r = rng(seed), T = texturas();
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
  const mat = std({ map: T.folha, alphaTest: 0.5, side: lado, roughness: 0.8 });
  if (vento) mat.onBeforeCompile = (sh) => { sh.uniforms.tmT = TM.t; sh.vertexShader = 'uniform float tmT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
    `#include <begin_vertex>\n vec2 b = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); transformed.x += sin(tmT*1.3 + b.x*2.1 + b.y*1.7) * ${vento.toFixed(3)} * position.y;`); };
  const im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
  const cores = paleta.map((p) => new THREE.Color(p));
  for (let i = 0; i < n; i++) {
    const [cx, cy, cz, rx, ry, rz] = volumes[i % volumes.length];
    let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1);
    V.set(cx + x * rx, cy + y * ry, cz + z * rz); E.set(r() * 6.28, r() * 6.28, r() * 6.28); Q.setFromEuler(E); const k = tam * (0.6 + r() * 0.8); S.set(k * 0.7, k, k);
    M.compose(V, Q, S); im.setMatrixAt(i, M);
    c.copy(cores[Math.floor(r() * cores.length)]).multiplyScalar(0.55 + 0.45 * cl((y + 1) / 2) + r() * 0.15); im.setColorAt(i, c);
  }
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; return im;
}

function tubo(pts, raio, mat, seg = 40) { const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); return new THREE.Mesh(new THREE.TubeGeometry(curva, seg, raio, 8, false), mat); }

export const PECAS_TERMINAL = {
  // Base do diorama: chão (s.area [x0,x1,z0,z1]) com laje cortada de terra escura de s.espessura.
  tm_base(ctx, s) {
    const T = texturas(), [x0, x1, z0, z1] = s.area ?? [-5, 5.5, -5, 5], e = s.espessura ?? 0.8, W = x1 - x0, D = z1 - z0;
    const g = new THREE.Group();
    const chao = T.chao.clone(); chao.needsUpdate = true; chao.repeat.set(W / 3, D / 3);
    const topo = new THREE.Mesh(new THREE.PlaneGeometry(W, D, 40, 40), std({ map: chao, color: s.cor ?? '#b0a890' })); topo.rotation.x = -Math.PI / 2; topo.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    { const p = topo.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (fbm(p.getX(i) * 0.6, p.getY(i) * 0.6, 4) - 0.5) * 0.12); topo.geometry.computeVertexNormals(); }
    const lado = new THREE.Mesh(new THREE.BoxGeometry(W, e, D), std({ color: '#1c1a14' })); lado.position.set((x0 + x1) / 2, -e / 2 - 0.03, (z0 + z1) / 2);
    g.add(topo, lado); return { obj: sombra(g, false, true), props: {} };
  },

  // Parede de chapa ao longo de x (em z = s.z), de s.x0 a s.x1, altura s.altura, com pilares e uma viga no alto.
  tm_parede(ctx, s) {
    const T = texturas(), x0 = s.x0 ?? -5, x1 = s.x1 ?? 5.5, z = s.z ?? -5, A = s.altura ?? 6, g = new THREE.Group();
    const t = T.chapa.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 3, A / 3);
    const chapa = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, A), std({ map: t, color: s.cor ?? '#a8b4a4', side: THREE.DoubleSide })); chapa.position.set((x0 + x1) / 2, A / 2, z);
    g.add(chapa);
    const fer = std({ map: T.ferrugem, roughness: 0.85, metalness: 0.2 });
    for (let x = x0 + 0.1; x <= x1; x += s.passo ?? 2.2) { const p = caixa(0.18, A + 0.4, 0.18, fer, 0); p.position.set(x, (A + 0.4) / 2, z + 0.1); g.add(p); }
    const viga = caixa(x1 - x0, 0.3, 0.25, fer, 0); viga.position.set((x0 + x1) / 2, A + 0.2, z + 0.12); g.add(viga);
    return { obj: sombra(g), props: {} };
  },

  // Treliça metálica ao longo de z (em x = s.x), com alambrado e mato escuro atrás; vigas por cima (s.vigas) em direção a -x.
  tm_trelica(ctx, s) {
    const T = texturas(), z0 = s.z0 ?? -5, z1 = s.z1 ?? 5, x = s.x ?? 5.3, A = s.altura ?? 6.5, g = new THREE.Group();
    const fer = std({ color: s.cor_ferro ?? '#4a4e48', roughness: 0.7, metalness: 0.35 });
    const barra = (a, b, r = 0.06) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)); const m = caixa(r, v.length(), r, fer, 0);
      m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); };
    const passo = s.passo ?? 1.6;
    for (let z = z0; z <= z1 + 1e-3; z += passo) { barra([x, 0, z], [x, A, z], 0.16); barra([x - 0.5, 0, z], [x - 0.5, A, z], 0.1); }
    for (let y = 0.8; y <= A; y += 1.4) { barra([x, y, z0], [x, y, z1], 0.08); barra([x - 0.5, y, z0], [x - 0.5, y, z1], 0.06); }
    for (let z = z0; z < z1 - 1e-3; z += passo) for (let y = 0.8; y < A - 1.4; y += 1.4) barra([x - 0.5, y, z], [x - 0.5, y + 1.4, z + passo], 0.05);
    for (const [zz, xx] of s.vigas ?? []) barra([x, A, zz], [xx, A + 0.4, zz], 0.2);
    const tt = T.tela.clone(); tt.needsUpdate = true; tt.repeat.set((z1 - z0) / 0.22, A / 0.22);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, A), std({ map: tt, alphaTest: 0.4, side: THREE.DoubleSide, color: '#b4beb4', metalness: 0.3 }));
    tela.rotation.y = Math.PI / 2; tela.position.set(x + 0.15, A / 2, (z0 + z1) / 2); g.add(tela);
    // mato escuro atrás da tela
    const fundo = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0 + 4, A + 3), std({ color: s.cor_fundo ?? '#4a5c50', emissive: s.cor_fundo ?? '#4a5c50', emissiveIntensity: s.brilho_fundo ?? 0.35 })); fundo.rotation.y = -Math.PI / 2; fundo.position.set(x + 2.5, (A + 3) / 2 - 0.5, (z0 + z1) / 2); g.add(fundo);
    const vols = []; for (let z = z0; z <= z1; z += 1.2) vols.push([x + 1.4, A * 0.22, z, 0.9, A * 0.3, 0.9]);
    g.add(massaFolhas(vols, s.folhas ?? 2200, 0.32, ['#1e2c18', '#2a3a20', '#33452a'], s.seed ?? 21));
    return { obj: sombra(g), props: {} };
  },

  // Trilho ao longo de x em z = s.z, de s.x0 a s.x1: dormentes de madeira podre, dois trilhos enferrujados, brita.
  tm_trilho(ctx, s) {
    const T = texturas(), x0 = s.x0 ?? -5, x1 = s.x1 ?? 5.5, z = s.z ?? 3.4, bit = s.bitola ?? 1.0, g = new THREE.Group(), r = rng(s.seed ?? 31);
    const fer = std({ map: T.ferrugem, color: '#b08a70', roughness: 0.6, metalness: 0.5 });
    const mad = std({ color: '#3e3428', roughness: 1 });
    const brita = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.08, bit + 1.0), std({ color: '#5c5648' })); brita.position.set((x0 + x1) / 2, 0.02, z); g.add(brita);
    for (let x = x0 + 0.2; x < x1; x += 0.62) { const d = caixa(0.24, 0.1, bit + 0.6, mad, 0); d.position.set(x + (r() - 0.5) * 0.05, 0.08, z); d.rotation.y = (r() - 0.5) * 0.08; g.add(d); }
    for (const dz of [-bit / 2, bit / 2]) { const tr = caixa(x1 - x0, 0.12, 0.07, fer, 0); tr.position.set((x0 + x1) / 2, 0.19, z + dz); g.add(tr); }
    return { obj: sombra(g), props: {} };
  },

  // Capim com vento por zonas: s.zonas [[x0,x1,z0,z1, n, altura, '#cor1', '#cor2']]; s.evitar [[x,z,raio]].
  tm_capim(ctx, s) {
    const r = rng(s.seed ?? 7), segs = 4, P = [], C = [], N = [], I = [];
    for (let b = 0; b < (s.laminas ?? 5); b++) {
      const ang = r() * 6.283, inc = 0.15 + r() * 0.4, h = 0.6 + r() * 0.4, w = 0.018 + r() * 0.012, ox = (r() - 0.5) * 0.14, oz = (r() - 0.5) * 0.14, dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx, base = P.length / 3;
      for (let j = 0; j <= segs; j++) { const t = j / segs, y = t * h, cur = inc * t * t * h, ww = w * (1 - t * 0.9);
        for (const sg of [-1, 1]) { P.push(ox + dx * cur + px * ww * sg, y, oz + dz * cur + pz * ww * sg); const l = 0.25 + 0.75 * Math.pow(t, 0.7); C.push(l, l, l); N.push(dx * 0.3, 1, dz * 0.3); } }
      for (let j = 0; j < segs; j++) { const a = base + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setIndex(I);
    { const nn = geo.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < nn.count; i++) { v.fromBufferAttribute(nn, i).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } }
    const vento = (sh) => { sh.uniforms.tmT = TM.t; sh.vertexShader = 'uniform float tmT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float hg = max(position.y, 0.0); vec2 b = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float w = sin(tmT*1.2 + b.x*0.9 + b.y*0.5)*0.55 + sin(tmT*2.7 + b.x*2.3 - b.y*1.9)*0.25 + 0.3;
        transformed.x += w * ${(0.1 * (s.vento ?? 1)).toFixed(3)} * hg*hg; transformed.z -= w * ${(0.06 * (s.vento ?? 1)).toFixed(3)} * hg*hg; }`); };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }); mat.onBeforeCompile = vento;
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dep.onBeforeCompile = vento;
    const pts = [], ev = s.evitar ?? [];
    for (const [x0, x1, z0, z1, n, alt, c1, c2] of s.zonas ?? []) {
      const a = new THREE.Color(c1 ?? '#6f7a3a'), b = new THREE.Color(c2 ?? c1 ?? '#a49a5a');
      for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
        if (ev.some(([ex, ez, er]) => Math.hypot(x - ex, z - ez) < er)) continue;
        const f = fbm(x * 0.7, z * 0.7, 13); if (f < (s.falhas ?? 0.3)) continue;
        pts.push([x, z, alt * (0.5 + 0.8 * f) * (0.7 + r() * 0.5), new THREE.Color().copy(a).lerp(b, cl(r() * 0.6 + fbm(x * 0.3, z * 0.3, 17) * 0.6)).multiplyScalar(0.8 + r() * 0.35)]); }
    }
    const im = new THREE.InstancedMesh(geo, mat, pts.length); im.customDepthMaterial = dep;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
    pts.forEach(([x, z, h, c], i) => { E.set((r() - 0.5) * 0.2, r() * 6.283, (r() - 0.5) * 0.2); Q.setFromEuler(E); V.set(x, 0, z); S.set(0.9 + r() * 0.5, h, 0.9 + r() * 0.5); M.compose(V, Q, S); im.setMatrixAt(i, M); im.setColorAt(i, c); });
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    return { obj: im, props: {}, tick: (t) => { TM.t.value = t; } };
  },

  // Terminal CRT bege num pedestal com teclado; tela animada (azul com janelas e barras; troca para verde de tempos em tempos).
  // s.pos, s.giro (graus; a tela olha para +z local), s.trocas [[t, 'azul'|'verde'|'estatica']]
  tm_terminal(ctx, s) {
    const T = texturas(), g = new THREE.Group(), beg = std({ map: T.bege, roughness: 0.7 }), esc = std({ color: '#2a2822', roughness: 0.8 });
    const ped = caixa(0.8, 0.95, 0.6, beg, 0.03); ped.position.y = 0.475; g.add(ped);
    const pes = caixa(0.86, 0.06, 0.66, esc, 0); pes.position.y = 0.03; g.add(pes);
    const gr = caixa(0.6, 0.35, 0.01, std({ map: T.grelha }), 0); gr.position.set(0, 0.45, 0.305); g.add(gr);
    const tec = caixa(0.78, 0.06, 0.32, beg, 0.02); tec.position.set(0, 0.98, 0.42); tec.rotation.x = 0.18; g.add(tec);
    const teclas = caixa(0.66, 0.02, 0.2, esc, 0); teclas.position.set(0, 1.02, 0.43); teclas.rotation.x = 0.18; g.add(teclas);
    const mon = caixa(0.82, 0.68, 0.72, beg, 0.05); mon.position.set(0, 1.36, -0.05); g.add(mon);
    const traseira = caixa(0.6, 0.5, 0.3, beg, 0.05); traseira.position.set(0, 1.34, -0.5); g.add(traseira);
    const moldura = caixa(0.66, 0.52, 0.04, esc, 0.01); moldura.position.set(0, 1.38, 0.31); g.add(moldura);
    // tela em canvas
    const cv = document.createElement('canvas'); cv.width = 160; cv.height = 120; const c2 = cv.getContext('2d');
    const tt = new THREE.CanvasTexture(cv); tt.colorSpace = THREE.SRGBColorSpace; tt.magFilter = THREE.NearestFilter; tt.minFilter = THREE.NearestFilter;
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44), new THREE.MeshBasicMaterial({ map: tt, toneMapped: false })); tela.position.set(0, 1.38, 0.335); g.add(tela);
    const luz = new THREE.PointLight('#5a8cff', s.luz ?? 1.6, 2.6, 2); luz.position.set(0, 1.85, 0.6); g.add(luz);
    const trocas = s.trocas ?? [[0, 'azul'], [3.4, 'estatica'], [3.6, 'verde'], [6.2, 'estatica'], [6.35, 'azul'], [9.6, 'verde']];
    let ultimo = '';
    const desenhar = (t) => {
      let modo = trocas[0][1]; for (const [tt0, m] of trocas) if (t >= tt0) modo = m;
      const passo = Math.floor(t * 8), chave = modo + passo; if (chave === ultimo) return; ultimo = chave;
      const r = rng(passo * 13 + 5);
      if (modo === 'estatica') { for (let y = 0; y < 120; y += 2) for (let x = 0; x < 160; x += 2) { const v = r() * 255 | 0; c2.fillStyle = `rgb(${v},${v},${v})`; c2.fillRect(x, y, 2, 2); } tt.needsUpdate = true; return; }
      const azul = modo === 'azul';
      c2.fillStyle = azul ? '#0b1e8a' : '#03140a'; c2.fillRect(0, 0, 160, 120);
      if (azul) {
        c2.fillStyle = '#3e6cff'; c2.fillRect(6, 6, 148, 10); c2.fillStyle = '#cfe0ff'; c2.fillRect(10, 9, 50, 4);
        c2.strokeStyle = '#7fa4ff'; c2.lineWidth = 2; c2.strokeRect(14, 24, 80, 70); c2.strokeRect(102, 24, 46, 70);
        for (let i = 0; i < 6; i++) { const w = 12 + ((Math.sin(t * 2 + i * 1.7) + 1) * 0.5) * 50; c2.fillStyle = i % 2 ? '#9fd0ff' : '#ffffff'; c2.fillRect(20, 30 + i * 10, w, 5); }
        const b = (Math.floor(t * 2) % 2) ? '#ffffff' : '#9fd0ff'; c2.fillStyle = b; c2.fillRect(108, 32, 34, 22); c2.fillStyle = '#0b1e8a'; c2.fillRect(114, 38, 22, 10);
        for (let i = 0; i < 4; i++) { c2.fillStyle = '#7fa4ff'; c2.fillRect(108, 62 + i * 7, 10 + r() * 24, 3); }
        c2.fillStyle = '#ffd23a'; c2.fillRect(14, 102, 6 + ((t * 30) % 120), 6);
      } else {
        c2.fillStyle = '#5cff7a'; const linhas = Math.floor((t * 6) % 14);
        for (let i = 0; i < linhas; i++) { const rr = rng(i * 7 + 1); let x = 8; while (x < 150) { const w = 3 + rr() * 18; if (rr() < 0.8) c2.fillRect(x, 8 + i * 8, w, 4); x += w + 4; } }
        if (Math.floor(t * 3) % 2) c2.fillRect(8, 8 + linhas * 8, 6, 5);
      }
      for (let y = 0; y < 120; y += 3) { c2.fillStyle = 'rgba(0,0,0,0.18)'; c2.fillRect(0, y, 160, 1); }
      tt.needsUpdate = true;
    };
    desenhar(0);
    return { obj: sombra(g), props: {}, tick: (t) => { desenhar(t); const fl = 0.92 + 0.08 * Math.sin(t * 37) * Math.sin(t * 11); luz.intensity = (s.luz ?? 1.6) * fl;
      let modo = trocas[0][1]; for (const [tt0, m] of trocas) if (t >= tt0) modo = m; luz.color.set(modo === 'verde' ? '#5cff7a' : modo === 'estatica' ? '#c8d0ff' : '#5a8cff'); } };
  },

  // Gabinete/torre bege com grade e um monitorzinho bege em cima (desligado, vidro escuro).
  tm_torre(ctx, s) {
    const T = texturas(), g = new THREE.Group(), beg = std({ map: T.bege, roughness: 0.7 }), esc = std({ color: '#1f1e1a', roughness: 0.5, metalness: 0.2 });
    const corpo = caixa(0.9, 1.35, 0.75, beg, 0.03); corpo.position.y = 0.675; g.add(corpo);
    const gr = caixa(0.6, 0.7, 0.01, std({ map: T.grelha }), 0); gr.position.set(0, 0.6, 0.38); g.add(gr);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.01), new THREE.MeshBasicMaterial({ color: '#ff3a2a', toneMapped: false })); led.position.set(0.3, 1.2, 0.38); g.add(led);
    const mon = caixa(0.55, 0.45, 0.5, beg, 0.04); mon.position.set(0, 1.6, -0.02); g.add(mon);
    const vid = caixa(0.42, 0.32, 0.02, esc, 0.01); vid.position.set(0, 1.62, 0.24); g.add(vid);
    return { obj: sombra(g), props: {}, tick: (t) => { led.visible = Math.sin(t * 2.3) > -0.3; } };
  },

  // Caixa elétrica bege simples (com grelha). s.tamanho [w,h,d]
  tm_caixa(ctx, s) {
    const T = texturas(), [w, h, d] = s.tamanho ?? [0.7, 0.75, 0.55], g = new THREE.Group();
    const c = caixa(w, h, d, std({ map: T.bege, roughness: 0.75 }), 0.03); c.position.y = h / 2; g.add(c);
    const gr = caixa(w * 0.7, h * 0.35, 0.01, std({ map: T.grelha }), 0); gr.position.set(0, h * 0.62, d / 2 + 0.005); g.add(gr);
    return { obj: sombra(g), props: {} };
  },

  // Cabos pendurados: s.lista [[[x,y,z], ...pontos], raio, '#cor']
  tm_cabos(ctx, s) {
    const g = new THREE.Group();
    for (const [pts, raio, cor] of s.lista ?? []) g.add(tubo(pts, raio ?? 0.04, std({ color: cor ?? '#1c1d1c', roughness: 0.55 })));
    return { obj: sombra(g), props: {} };
  },

  // Massa de folhas: s.volumes [[cx,cy,cz,rx,ry,rz]], s.n, s.tamanho, s.cores, s.vento
  tm_folhas(ctx, s) {
    return { obj: massaFolhas(s.volumes ?? [[0, 3, 0, 1, 1, 1]], s.n ?? 2000, s.tamanho ?? 0.3, s.cores ?? ['#2c4022', '#3f5a2c', '#5a7638'], s.seed ?? 41, { vento: s.vento ?? 0.04 }), props: {}, tick: (t) => { TM.t.value = t; } };
  },

  // Pólen/poeira subindo devagar no feixe: s.n, s.caixa [x0,x1,y0,y1,z0,z1], s.tamanho
  tm_poeira(ctx, s) {
    const T = texturas(), n = s.n ?? 300, r = rng(s.seed ?? 51), [x0, x1, y0, y1, z0, z1] = s.caixa ?? [-1, 3, 0.3, 4, -1, 3];
    const base = Array.from({ length: n }, () => [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), z0 + r() * (z1 - z0), r() * 100]);
    const pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: T.ponto, size: s.tamanho ?? 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: s.cor ?? '#fff1c0', opacity: s.opacidade ?? 0.9 });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
    const tick = (t) => { base.forEach(([x, y, z, f], i) => { const H = y1 - y0, yy = y0 + ((y - y0 + t * 0.08) % H);
      pos[i * 3] = x + Math.sin(t * 0.4 + f) * 0.25; pos[i * 3 + 1] = yy; pos[i * 3 + 2] = z + Math.cos(t * 0.33 + f * 1.3) * 0.25; }); geo.attributes.position.needsUpdate = true; };
    tick(0); return { obj: pts, props: {}, tick };
  },

  // Plataforma metálica elevada (grade, pés, guarda-corpo na frente): s.pos (centro no chão), s.tamanho [w, d], s.altura, rotY
  tm_plataforma(ctx, s) {
    const g = new THREE.Group(), [w, d] = s.tamanho ?? [2.4, 1.8], h = s.altura ?? 1.3, T = texturas();
    const fer = std({ color: s.cor ?? '#3e423c', roughness: 0.65, metalness: 0.4 }), fer2 = std({ map: T.ferrugem, color: '#8a7466', roughness: 0.8, metalness: 0.3 });
    const grade = tex(128, 128, (c, W, H) => { c.fillStyle = '#5a5e56'; c.fillRect(0, 0, W, H); c.fillStyle = '#1a1c18'; for (let y = 4; y < H; y += 16) for (let x = 4; x < W; x += 16) c.fillRect(x, y, 10, 10); });
    grade.repeat.set(w / 0.5, d / 0.5);
    const piso = caixa(w, 0.06, d, std({ map: grade, roughness: 0.7, metalness: 0.3 }), 0); piso.position.y = h; g.add(piso);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = caixa(0.12, h, 0.12, fer, 0); p.position.set(sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08)); g.add(p); }
    for (const sz of [-1, 1]) { const v = caixa(w, 0.14, 0.1, fer2, 0); v.position.set(0, h - 0.1, sz * (d / 2 - 0.05)); g.add(v); }
    // diagonais entre os pés da frente
    const dg = caixa(0.06, Math.hypot(w - 0.2, h - 0.3), 0.06, fer, 0); dg.position.set(0, h / 2, d / 2 - 0.08); dg.rotation.z = Math.atan2(w - 0.2, h - 0.3); g.add(dg);
    // guarda-corpo na frente e de um lado
    for (const x of [-w / 2 + 0.05, 0, w / 2 - 0.05]) { const p = caixa(0.05, 0.9, 0.05, fer, 0); p.position.set(x, h + 0.45, d / 2 - 0.05); g.add(p); }
    const cor = caixa(w, 0.05, 0.05, fer, 0); cor.position.set(0, h + 0.9, d / 2 - 0.05); g.add(cor);
    const cor2 = caixa(w, 0.04, 0.04, fer, 0); cor2.position.set(0, h + 0.48, d / 2 - 0.05); g.add(cor2);
    return { obj: sombra(g), props: {} };
  },

  // Mochila simples (corpo + tampa + alças) para pendurar nas costas do ator; s.pos, s.giro, s.cor
  tm_mochila(ctx, s) {
    const g = new THREE.Group(), m = std({ color: s.cor ?? '#3a3226', roughness: 0.85 }), m2 = std({ color: '#1e1a14' });
    const c = caixa(0.3, 0.36, 0.14, m, 0.04); g.add(c); const tampa = caixa(0.3, 0.12, 0.16, m2, 0.03); tampa.position.set(0, 0.15, 0.01); g.add(tampa);
    const bolso = caixa(0.2, 0.14, 0.05, m2, 0.02); bolso.position.set(0, -0.08, -0.08); g.add(bolso);
    return { obj: sombra(g), props: {} };
  },
};
