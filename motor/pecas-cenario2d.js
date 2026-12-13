// Estudo "cenário 3D + bonecos 2D" (Claude, 28/11/2026). Técnica de jogos isométricos dos anos 2000 (mundo 3D pintado,
// personagens em sprite de 8 direções, sombra em disco). Tudo desenho NOSSO, por código: nenhum personagem, mapa, textura
// ou música de jogo existente. Registradas em OBJETOS no fim de objetos.js (só acréscimo). Determinístico (função de t).
// Peças: terreno_pintado · agua_pintada · casa_pintada · arvore_pintada · fonte_pintada · barraca · tufos · boneco_sprite
// · magia_raio · subir_nivel (combate, 28/11)
import * as THREE from 'three';
import { rng, clamp, rad } from './util.js';

// ---------------------------------------------------------------- ruído 2D e relevo compartilhado
function hash2(x, y, s) { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s = 0) => 0.5 * vnoise(x, y, s) + 0.3 * vnoise(x * 2.1, y * 2.1, s + 5) + 0.2 * vnoise(x * 4.3, y * 4.3, s + 9);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// O terreno publica aqui a sua função de altura; bonecos e objetos com "no_chao" a usam.
const RELEVO = { altura: () => 0 };
function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / L); return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz);
}
const distCaminho = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distSeg(x, z, pts[i], pts[i + 1])); return d; };

function texCanvas(w, h, desenhar, pixel = false) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenhar(cv.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  if (pixel) { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false; } else tx.anisotropy = 8;
  return tx;
}
const hex = (c) => new THREE.Color(c);
function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
const rgb = (h) => { const c = hex(h); return [c.r * 255, c.g * 255, c.b * 255]; };
function malha(geo, mat, pai, x = 0, y = 0, z = 0, sombra = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m; }

// ---------------------------------------------------------------- terreno pintado
// tamanho [W,D]; caminhos: [[ [x,z],... ], largura]; praca {centro:[x,z], raio}; riacho {x, amp, freq, largura};
// colinas {inicio, fim, altura}. Textura pintada pixel a pixel (gramas misturadas, terra, pedras), filtro suave.
function terreno(ctx, s) {
  const [W, D] = s.tamanho ?? [48, 48], seg = s.segmentos ?? 120, sd = s.seed ?? 3;
  const cam = (s.caminhos ?? []).map((c) => ({ pts: c[0], larg: c[1] ?? 1.6 }));
  const pr = s.praca, ri = s.riacho, co = s.colinas ?? { inicio: 15, fim: 23, altura: 3.5 };
  const xRiacho = (z) => ri.x + ri.amp * Math.sin(z * ri.freq);
  function altura(x, z) {
    const r = Math.hypot(x, z);
    let h = co.altura * sstep(co.inicio, co.fim, r) * (0.45 + 0.75 * fbm(x * 0.12, z * 0.12, sd));
    h += 0.18 * (fbm(x * 0.35, z * 0.35, sd + 2) - 0.5) * sstep(4, 9, r);              // ondulação fora da vila
    if (ri) { const d = Math.abs(x - xRiacho(z)); h -= 0.75 * (1 - sstep(ri.largura * 0.35, ri.largura * 0.9, d)); }
    if (pr) h *= sstep(pr.raio, pr.raio + 2, Math.hypot(x - pr.centro[0], z - pr.centro[1]));
    for (const c of cam) h *= 0.3 + 0.7 * sstep(c.larg * 0.6, c.larg * 1.6, distCaminho(x, z, c.pts));
    return h;
  }
  RELEVO.altura = altura;
  const N = s.textura ?? 1024;
  const grama = [rgb('#5f8f3a'), rgb('#76a443'), rgb('#8db651'), rgb('#4c7a33')], terra = [rgb('#b48a5a'), rgb('#9c744a'), rgb('#c9a273')];
  const pedra = [rgb('#a7a196'), rgb('#8d877c'), rgb('#bdb6a8')], rocha = rgb('#7d7466'), areia = rgb('#c8b58a'), lodo = rgb('#5d6b4a');
  const tx = texCanvas(N, N, (c) => {
    const img = c.createImageData(N, N), d = img.data;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i / N - 0.5) * W, z = (j / N - 0.5) * D;
      const n1 = fbm(x * 0.25, z * 0.25, sd + 11), n2 = vnoise(x * 1.7, z * 1.7, sd + 13), n3 = hash2(i, j, sd);
      let col = n1 < 0.38 ? mixC(grama[3], grama[0], n1 / 0.38) : n1 < 0.62 ? mixC(grama[0], grama[1], (n1 - 0.38) / 0.24) : mixC(grama[1], grama[2], (n1 - 0.62) / 0.38);
      col = mixC(col, n2 > 0.5 ? grama[2] : grama[3], 0.18 * Math.abs(n2 - 0.5) * 2);
      const h = altura(x, z), r = Math.hypot(x, z);
      col = mixC(col, rocha, clamp((h - 1.6) / 1.6) * (0.4 + 0.5 * n2));               // encosta com pedra
      if (ri) { const dr = Math.abs(x - xRiacho(z)); col = mixC(col, areia, 1 - sstep(ri.largura * 0.55, ri.largura * 0.95, dr + (n2 - 0.5) * 0.5)); col = mixC(col, lodo, 1 - sstep(0.2, ri.largura * 0.55, dr)); }
      for (const cm of cam) {                                                             // trilha de terra com borda irregular
        const dc = distCaminho(x, z, cm.pts) + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.3;
        const k = 1 - sstep(cm.larg * 0.42, cm.larg * 0.62, dc);
        if (k > 0) { let t = mixC(terra[0], terra[1], n2); if (n3 > 0.985) t = pedra[1]; col = mixC(col, t, k); }
      }
      if (pr) {                                                                           // praça de pedra (lajotas)
        const dx = x - pr.centro[0], dz = z - pr.centro[1], dp = Math.hypot(dx, dz) + (n2 - 0.5) * 0.35;
        const k = 1 - sstep(pr.raio - 0.15, pr.raio + 0.25, dp);
        if (k > 0) {
          const a = Math.atan2(dz, dx), anel = Math.floor(dp / 0.55), setor = Math.floor((a + Math.PI) / (Math.PI * 2) * (8 + anel * 6));
          const fr = dp / 0.55 - anel, fs = ((a + Math.PI) / (Math.PI * 2) * (8 + anel * 6)) % 1;
          const junta = fr < 0.09 || fs < 0.06 * (1 + anel * 0.4);
          let p = mixC(pedra[0], pedra[2], hash2(anel, setor, sd));
          p = mixC(p, pedra[1], 0.35 * n2); if (junta) p = mixC(p, [90, 84, 74], 0.75);
          col = mixC(col, p, k);
        }
      }
      col = mixC(col, [30, 50, 25], 0.10 * sstep(0.62, 1, n3) * sstep(2, 6, r));           // "pinceladas" escuras
      const o = (j * N + i) * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  const geo = new THREE.PlaneGeometry(W, D, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, altura(p.getX(k), p.getZ(k)));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tx })); m.receiveShadow = true;
  return { obj: m };
}

// ---------------------------------------------------------------- água com textura que corre
function desenharAgua(c, W, H, seed) {
  const r = rng(seed); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3f8fbf'); g.addColorStop(1, '#2f77a8');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(${150 + r() * 80},${210 + r() * 40},255,${0.25 + r() * 0.4})`; const x = r() * W, y = r() * H, w = 6 + r() * 26; c.fillRect(x, y, w, 2); c.fillRect(x + w * 0.3, y + 2, w * 0.4, 1); }
}
function agua(ctx, s) {
  const tx = texCanvas(128, 128, (c, W, H) => desenharAgua(c, W, H, s.seed ?? 5), true); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  const [W, D] = s.tamanho ?? [48, 48]; tx.repeat.set(W / 3, D / 3);
  const mat = new THREE.MeshLambertMaterial({ map: tx, transparent: true, opacity: s.opacidade ?? 0.88, emissive: hex('#1d4a6a'), emissiveIntensity: 0.35 });
  const geo = s.circulo ? new THREE.CircleGeometry(s.circulo, 32) : new THREE.PlaneGeometry(W, D); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true;
  const [vx, vz] = s.velocidade ?? [0, 0.12];
  return { obj: m, tick: (t) => { tx.offset.set(vx * t + 0.03 * Math.sin(t * 0.9), vz * t); } };
}

// ---------------------------------------------------------------- casa (enxaimel + telhado de duas águas)
function desenharParede(c, W, H, s) {
  const r = rng(s.seed ?? 1);
  c.fillStyle = s.reboco ?? '#efe2c4'; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 140; k++) { c.fillStyle = `rgba(${150 + r() * 60},${120 + r() * 50},${80 + r() * 40},${0.05 + r() * 0.08})`; c.beginPath(); c.ellipse(r() * W, r() * H, 4 + r() * 18, 3 + r() * 10, 0, 0, 7); c.fill(); }
  const vg = c.createLinearGradient(0, H * 0.7, 0, H); vg.addColorStop(0, 'rgba(90,70,40,0)'); vg.addColorStop(1, 'rgba(90,70,40,0.35)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  const madeira = s.madeira ?? '#6b4a2e', b = W * 0.045;
  c.fillStyle = madeira; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b); c.fillRect(0, 0, b, H); c.fillRect(W - b, 0, b, H); c.fillRect(0, H * 0.48, W, b * 0.8);
  c.save(); c.strokeStyle = madeira; c.lineWidth = b * 0.8; c.beginPath(); c.moveTo(b, H * 0.48); c.lineTo(W * 0.3, b); c.moveTo(W - b, H * 0.48); c.lineTo(W * 0.7, b); c.stroke(); c.restore();
  c.fillStyle = 'rgba(255,240,200,0.18)'; c.fillRect(0, 0, W, b * 0.3);                // luz na madeira
}
function desenharJanela(c, W, H) {
  c.fillStyle = '#5a3c22'; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffd88a'); g.addColorStop(1, '#e09a45'); c.fillStyle = g; c.fillRect(W * 0.12, H * 0.12, W * 0.76, H * 0.76);
  c.fillStyle = '#5a3c22'; c.fillRect(W * 0.47, 0, W * 0.06, H); c.fillRect(0, H * 0.47, W, H * 0.06);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(W * 0.16, H * 0.16, W * 0.12, H * 0.08);
}
function desenharPorta(c, W, H) {
  c.fillStyle = '#7a4f2c'; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#6c4426' : '#87593a'; c.fillRect(k * W / 4, 0, W / 4 - 2, H); }
  c.fillStyle = '#3a2615'; c.fillRect(0, H * 0.2, W, H * 0.06); c.fillRect(0, H * 0.72, W, H * 0.06);
  c.fillStyle = '#e8c35a'; c.fillRect(W * 0.78, H * 0.5, W * 0.08, H * 0.05);
}
function desenharTelha(c, W, H, cor) {
  const base = hex(cor), esc = base.clone().multiplyScalar(0.7), cla = base.clone().lerp(hex('#ffffff'), 0.25);
  c.fillStyle = `#${base.getHexString()}`; c.fillRect(0, 0, W, H);
  const fil = 8, alt = H / fil;
  for (let f = 0; f < fil; f++) {
    const y = f * alt, desl = f % 2 ? W / 16 : 0;
    for (let k = -1; k < 9; k++) {
      const x = k * W / 8 + desl;
      const g = c.createLinearGradient(0, y, 0, y + alt); g.addColorStop(0, `#${cla.getHexString()}`); g.addColorStop(1, `#${esc.getHexString()}`);
      c.fillStyle = g; c.beginPath(); c.roundRect(x + 1, y + 1, W / 8 - 2, alt - 1, [0, 0, 6, 6]); c.fill();
    }
  }
}
function casa(ctx, s) {
  const g = new THREE.Group(); const [L, P, A] = s.tamanho ?? [4, 3.2, 2.4];
  const texP = texCanvas(256, 256, (c, W, H) => desenharParede(c, W, H, s));
  const matP = new THREE.MeshLambertMaterial({ map: texP });
  malha(new THREE.BoxGeometry(L, A, P), matP, g, 0, A / 2, 0);
  // base de pedra
  malha(new THREE.BoxGeometry(L + 0.12, 0.3, P + 0.12), new THREE.MeshLambertMaterial({ color: '#8f877a' }), g, 0, 0.12, 0);
  // telhado: duas placas inclinadas + oitões
  const inc = rad(s.inclinacao ?? 36), aba = 0.35, meia = P / 2 + aba, comp = meia / Math.cos(inc), alt = (P / 2) * Math.tan(inc);
  const texT = texCanvas(256, 256, (c, W, H) => desenharTelha(c, W, H, s.telhado ?? '#b5493a')); texT.wrapS = texT.wrapT = THREE.RepeatWrapping; texT.repeat.set(L / 1.6, comp / 1.6);
  const matT = new THREE.MeshLambertMaterial({ map: texT });
  for (const lado of [-1, 1]) {
    const pl = malha(new THREE.BoxGeometry(L + 0.5, 0.12, comp), matT, g, 0, A + alt - (meia / 2) * Math.tan(inc) + 0.06, lado * meia / 2);
    pl.rotation.x = lado * inc;
  }
  const tri = new THREE.Shape(); tri.moveTo(-P / 2, 0); tri.lineTo(P / 2, 0); tri.lineTo(0, alt); tri.closePath();
  const tgeo = new THREE.ShapeGeometry(tri); const uv = tgeo.attributes.uv, pp = tgeo.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (pp.getX(k) + P / 2) / P, pp.getY(k) / alt * 0.5);
  for (const lado of [-1, 1]) { const o = malha(tgeo, matP, g, lado * (L / 2 + 0.001), A, 0); o.rotation.y = lado * Math.PI / 2; }
  // chaminé
  if (s.chamine !== false) malha(new THREE.BoxGeometry(0.45, 1.1, 0.45), new THREE.MeshLambertMaterial({ color: '#9b8f80' }), g, L * 0.28, A + alt * 0.75, -P * 0.18);
  // porta e janelas na frente (+Z)
  const tPorta = texCanvas(64, 128, desenharPorta), tJan = texCanvas(64, 64, desenharJanela);
  const porta = malha(new THREE.PlaneGeometry(0.85, 1.55), new THREE.MeshLambertMaterial({ map: tPorta }), g, s.porta ?? -L * 0.18, 0.92, P / 2 + 0.005, false);
  const matJ = new THREE.MeshLambertMaterial({ map: tJan, emissive: hex('#ffb04a'), emissiveIntensity: s.luz_janela ?? 0.25, emissiveMap: tJan });
  for (const jx of s.janelas ?? [L * 0.22]) malha(new THREE.PlaneGeometry(0.7, 0.7), matJ, g, jx, 1.55, P / 2 + 0.005, false);
  for (const lado of [-1, 1]) malha(new THREE.PlaneGeometry(0.7, 0.7), matJ, g, lado * (L / 2 + 0.005), 1.5, 0, false).rotation.y = lado * Math.PI / 2;
  // toldo da porta
  malha(new THREE.BoxGeometry(1.2, 0.06, 0.5), new THREE.MeshLambertMaterial({ color: '#6b4a2e' }), g, porta.position.x, 1.85, P / 2 + 0.25).rotation.x = rad(18);
  if (s.pos) s.pos[1] = s.pos[1] || RELEVO.altura(s.pos[0], s.pos[2]) - 0.05;
  return { obj: g };
}

// ---------------------------------------------------------------- árvore (copa redonda com folhagem pintada)
function desenharFolhas(c, W, H, seed, base) {
  const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, W, H);
  const tons = ['#2f5e22', '#3f7a2c', '#58983a', '#7cbf4e', '#a6d66a'];
  for (let k = 0; k < 520; k++) { const t = Math.min(4, Math.floor(r() * r() * 5 + r() * 1.4)); c.fillStyle = tons[t]; c.beginPath(); c.ellipse(r() * W, r() * H, 3 + r() * 7, 2 + r() * 5, r() * 3, 0, 7); c.fill(); }
}
const FOLHA_CACHE = {};
function arvore(ctx, s) {
  const g = new THREE.Group(), r = rng(s.seed ?? 1), esc = s.tamanho ?? 1;
  const chave = s.folha ?? '#3c7029';
  if (!FOLHA_CACHE[chave]) { const t = texCanvas(256, 256, (c, W, H) => desenharFolhas(c, W, H, 9, chave)); t.wrapS = t.wrapT = THREE.RepeatWrapping; FOLHA_CACHE[chave] = new THREE.MeshLambertMaterial({ map: t }); }
  const tronco = malha(new THREE.CylinderGeometry(0.13 * esc, 0.24 * esc, 1.6 * esc, 7), new THREE.MeshLambertMaterial({ color: '#6e4b2e' }), g, 0, 0.8 * esc, 0);
  tronco.rotation.z = (r() - 0.5) * 0.12;
  const n = s.copas ?? 4;
  for (let k = 0; k < n; k++) {
    const rr = (0.85 + r() * 0.5) * esc, a = r() * 7, d = k ? (0.45 + r() * 0.35) * esc : 0;
    const geo = new THREE.IcosahedronGeometry(rr, 1); const p = geo.attributes.position;
    for (let v = 0; v < p.count; v++) { const f = 1 + 0.12 * (hash2(p.getX(v) * 7, p.getY(v) * 7 + p.getZ(v) * 3, k) - 0.5); p.setXYZ(v, p.getX(v) * f, p.getY(v) * f * 0.85, p.getZ(v) * f); }
    geo.computeVertexNormals();
    malha(geo, FOLHA_CACHE[chave], g, Math.cos(a) * d, (1.75 + (k ? r() * 0.6 : 0.3)) * esc, Math.sin(a) * d);
  }
  if (s.pos) s.pos[1] = RELEVO.altura(s.pos[0], s.pos[2]) - 0.05;
  return { obj: g };
}

// ---------------------------------------------------------------- fonte da praça
function fonte(ctx, s) {
  const g = new THREE.Group();
  const pedra = new THREE.MeshLambertMaterial({ map: texCanvas(128, 128, (c, W, H) => { const r = rng(4); c.fillStyle = '#b3ab9c'; c.fillRect(0, 0, W, H); for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(80,70,60,${0.1 + r() * 0.2})`; c.fillRect(r() * W, r() * H, 10 + r() * 20, 2); } c.fillStyle = 'rgba(70,60,50,0.6)'; for (let y = 0; y < H; y += 32) c.fillRect(0, y, W, 3); }) });
  const anel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.8, 0.55, 28, 1, true), pedra); anel.position.y = 0.27; anel.castShadow = anel.receiveShadow = true; g.add(anel);
  malha(new THREE.TorusGeometry(1.72, 0.12, 6, 28), pedra, g, 0, 0.56, 0).rotation.x = Math.PI / 2;
  malha(new THREE.CylinderGeometry(0.22, 0.32, 1.4, 10), pedra, g, 0, 0.7, 0);
  malha(new THREE.CylinderGeometry(0.75, 0.3, 0.25, 16), pedra, g, 0, 1.45, 0);
  malha(new THREE.SphereGeometry(0.18, 10, 8), pedra, g, 0, 1.75, 0);
  const ag = agua(ctx, { circulo: 1.65, velocidade: [0.05, 0.05], seed: 8 }); ag.obj.position.y = 0.45; g.add(ag.obj);
  const ag2 = agua(ctx, { circulo: 0.7, velocidade: [0.08, 0.03], seed: 9 }); ag2.obj.position.y = 1.58; g.add(ag2.obj);
  // jatos: cones translúcidos com textura correndo
  const tj = texCanvas(64, 64, (c, W, H) => { const r = rng(12); for (let k = 0; k < 70; k++) { c.fillStyle = `rgba(225,245,255,${0.25 + r() * 0.55})`; c.fillRect(r() * W, r() * H, 1 + (r() * 2 | 0), 6 + r() * 18); } }, true); tj.wrapS = tj.wrapT = THREE.RepeatWrapping; tj.repeat.set(4, 1);
  const mj = new THREE.MeshBasicMaterial({ map: tj, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const jato = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.62, 1.05, 20, 1, true), mj); jato.position.y = 0.98; g.add(jato);
  if (s.pos) s.pos[1] = RELEVO.altura(s.pos[0], s.pos[2]);
  return { obj: g, tick: (t) => { ag.tick(t); ag2.tick(t); tj.offset.y = -t * 1.4; } };
}

// ---------------------------------------------------------------- barraca de feira
function barraca(ctx, s) {
  const g = new THREE.Group(), madeira = new THREE.MeshLambertMaterial({ color: '#7a5434' });
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) malha(new THREE.BoxGeometry(0.1, 2.1, 0.1), madeira, g, x, 1.05, z);
  malha(new THREE.BoxGeometry(2.1, 0.9, 0.9), madeira, g, 0, 0.45, 0.15);
  const lona = texCanvas(64, 64, (c, W, H) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#f4ecd8' : (s.cor ?? '#c8423a'); c.fillRect(k * W / 8, 0, W / 8, H); } }, true);
  malha(new THREE.BoxGeometry(2.5, 0.05, 1.7), new THREE.MeshLambertMaterial({ map: lona }), g, 0, 2.15, 0).rotation.x = rad(-12);
  const r = rng(s.seed ?? 2), frutas = ['#e5482f', '#f2b234', '#7fbf3f', '#b03a6e'];
  for (let k = 0; k < 18; k++) malha(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: frutas[k % 4] }), g, -0.85 + r() * 1.7, 0.96, -0.1 + r() * 0.5);
  for (const [x, z] of [[1.5, 0.2], [1.55, -0.55]]) malha(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 12), new THREE.MeshLambertMaterial({ color: '#8a5d36' }), g, x, 0.35, z);
  if (s.pos) s.pos[1] = RELEVO.altura(s.pos[0], s.pos[2]);
  return { obj: g };
}

// ---------------------------------------------------------------- tufos de grama e flores (cartões cruzados)
function tufos(ctx, s) {
  const g = new THREE.Group(), r = rng(s.seed ?? 7), n = s.n ?? 400, [W, D] = s.area ?? [40, 40];
  const tipos = [['#4f8a2f', '#7dbb47', null], ['#4f8a2f', '#7dbb47', '#f5e14a'], ['#4f8a2f', '#7dbb47', '#f3f0f5'], ['#4f8a2f', '#7dbb47', '#e86a9a']];
  for (const [ti, [c1, c2, flor]] of tipos.entries()) {
    const tx = texCanvas(32, 32, (c, W2, H2) => {
      const rr = rng(ti + 30); for (let k = 0; k < 9; k++) { c.strokeStyle = k % 2 ? c1 : c2; c.lineWidth = 2; const x = 6 + rr() * 20; c.beginPath(); c.moveTo(x, H2); c.lineTo(x + (rr() - 0.5) * 10, 8 + rr() * 12); c.stroke(); }
      if (flor) for (let k = 0; k < 3; k++) { c.fillStyle = flor; const x = 7 + rr() * 18, y = 6 + rr() * 10; c.fillRect(x - 2, y - 2, 4, 4); c.fillStyle = '#f2a33a'; c.fillRect(x - 1, y - 1, 2, 2); }
    }, true);
    const mat = new THREE.MeshLambertMaterial({ map: tx, alphaTest: 0.5, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(0.55, 0.55); geo.translate(0, 0.27, 0);
    const cnt = Math.round(n / tipos.length) * 2, im = new THREE.InstancedMesh(geo, mat, cnt), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let k = 0, tent = 0;
    while (k < cnt && tent++ < cnt * 20) {
      const x = (r() - 0.5) * W, z = (r() - 0.5) * D;
      if ((s.evitar ?? []).some(([cx, cz, raio]) => Math.hypot(x - cx, z - cz) < raio)) continue;
      if (s.caminhos && s.caminhos.some((pts) => distCaminho(x, z, pts) < 1.3)) continue;
      const y = RELEVO.altura(x, z), sc = 0.7 + r() * 0.7, a = r() * 3;
      for (const extra of [0, Math.PI / 2]) { e.set(0, a + extra, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, y - 0.03, z), q, new THREE.Vector3(sc, sc, sc)); im.setMatrixAt(k++, m4); }
    }
    im.count = k; im.receiveShadow = true; g.add(im);
  }
  return { obj: g };
}

// ---------------------------------------------------------------- boneco em sprite de 8 direções
// Folha (atlas) desenhada por código: 5 direções desenhadas (frente, 3/4 frente, lado, 3/4 costas, costas) e as outras 3
// espelhadas — como os jogos da época. Quadros: 0 parado, 1–4 andando, 5 parado (respira), 6–7 aceno,
// 8 preparo do golpe, 9 golpe (com rastro), 10 fim do golpe, 11 dor, 12 conjurando.
// O plano sempre encara a câmera (billboard); a direção desenhada sai do ângulo entre o rumo do boneco e a câmera.
// Combate (28/11, tudo função de t): ataques [[t, alvo]], dano [[t, valor, normal|critico|recebido|miss]], hp, morte t,
// conjura [[t0, t1]] (barra de conjuração), encarar (id), pula (monstro saltitante).
const FW = 32, FH = 48, COLS = 13, LINHAS = 5;
function linha(P, x0, y0, x1, y1, cor, esp = 2) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0 || 1;
  for (let k = 0; k <= n; k++) P(Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), esp, esp, cor);
}
function desenharArma(P, dir, q, pal) {
  const esp = (dir >= 3) ? (x) => 31 - x : (x) => x;                       // costas: arma do outro lado
  const L = (x0, y0, x1, y1, cor, e) => linha(P, esp(x0), y0, esp(x1), y1, cor, e);
  const lam = pal.lamina ?? '#e3e9f0', fio = pal.fio ?? '#8f9bab', cabo = '#6b4a2e', guarda = '#e8c35a';
  if (pal.arma === 'cajado') {
    const x = dir === 2 ? 10 : 24, up = q === 12 ? -6 : 0;
    L(x, 14 + up, x, 45 + up, '#7a5434', 1); P(esp(x) - 1, 11 + up, 3, 3, q === 12 ? '#bff4ff' : '#59c3e8');
    return;
  }
  if (pal.arma !== 'espada') return;
  const lado = dir === 2;
  if (q === 8) { L(lado ? 18 : 24, 27, lado ? 24 : 29, 9, lam); L(lado ? 18 : 24, 27, lado ? 20 : 25, 23, fio, 1); P(esp(lado ? 17 : 22), 27, 4, 2, guarda); }
  else if (q === 9) {
    for (let k = 0; k < 9; k++) { const a = -1.2 + k * 0.3; P(esp(Math.round(15 + Math.cos(a + 1.9) * 13)), Math.round(26 + Math.sin(a + 1.9) * -14 + 10), 2, 2, 'rgba(255,255,255,0.75)'); }
    if (lado) { L(11, 31, 1, 33, lam); L(11, 32, 3, 33, fio, 1); P(11, 29, 2, 5, guarda); }
    else { L(15, 34, 3, 43, lam); L(14, 35, 5, 42, fio, 1); P(14, 32, 4, 2, guarda); }
  } else if (q === 10) {
    if (lado) { L(11, 36, 3, 45, lam); P(10, 35, 3, 2, guarda); } else { L(13, 38, 6, 46, lam); P(12, 37, 3, 2, guarda); }
  } else {                                                                  // carregando ao lado do corpo
    if (lado) { L(17, 36, 20, 46, lam, 1); P(16, 35, 3, 2, guarda); }
    else { L(24, 33, 24, 46, lam); L(24, 33, 24, 45, fio, 1); P(23, 31, 4, 2, guarda); P(24, 29, 2, 2, cabo); }
  }
}
function desenharBoneco(c, dir, q, pal) {
  const P = (x, y, w, h, cor) => { if (!cor) return; c.fillStyle = cor; c.fillRect(x, y, w, h); };
  if (pal.especie === 'cogumelo') return desenharCogumelo(c, P, dir, q, pal);
  const andando = q >= 1 && q <= 4, fase = andando ? q - 1 : 0;           // 0 passo A, 1 junto, 2 passo B, 3 junto
  const bob = andando && (fase === 0 || fase === 2) ? -1 : (q === 5 || q === 8 ? -1 : q === 11 ? 1 : 0);
  const manto = pal.roupa === 'manto', lado = dir === 2, costas = dir >= 3;
  const pele = pal.pele, peleS = pal.pele_sombra, cab = pal.cabelo, cabS = pal.cabelo_sombra, top = pal.tunica, topS = pal.tunica_sombra, calca = pal.calca, sap = pal.sapato;
  if (costas) desenharArma(P, dir, q, pal);
  // pernas
  const yP = 39 + bob;
  if (!manto) {
    if (lado) {
      const sep = fase === 0 ? [11, 19] : fase === 2 ? [19, 11] : q === 9 ? [11, 19] : [14, 16];
      P(sep[1], yP, 3, 7 - bob, calca); P(sep[1] - 1, 44, 4, 2, sap);
      P(sep[0], yP, 3, 7 - bob, calca); P(sep[0] - 1, 44, 4, 2, sap);
    } else {
      const lev = fase === 0 ? [2, 0] : fase === 2 ? [0, 2] : [0, 0], xs = dir === 1 || dir === 3 ? [12, 17] : q === 9 ? [11, 19] : [12, 18];
      P(xs[0], yP, 3, 7 - bob - lev[0], calca); P(xs[0], 44 - lev[0], 3, 2, sap);
      P(xs[1], yP, 3, 7 - bob - lev[1], calca); P(xs[1], 44 - lev[1], 3, 2, sap);
    }
  }
  // tronco
  const yT = 28 + bob, xT = lado ? 12 : 10, wT = lado ? 9 : 12, hT = manto ? 17 - bob : 11;
  if (manto) { P(xT - 1, yT, wT + 2, hT, top); P(xT + wT - 1, yT, 2, hT, topS); P(xT - 1, 43, wT + 2, 2, topS); if (andando) P(fase === 0 ? xT : xT + wT - 3, 45, 3, 1, sap); }
  else { P(xT, yT, wT, hT, top); P(xT + wT - 2, yT, 2, hT, topS); P(xT, yT + 6, wT, 1, pal.cinto); }
  if (pal.capa && costas) P(xT - 1, yT, wT + 2, hT + 3, pal.capa);
  // braços
  const balanco = andando ? (fase === 0 ? 1 : fase === 2 ? -1 : 0) : 0;
  if (q === 6 || q === 7) {                                                   // aceno: braço direito para cima
    P(xT - 2, yT + 1, 2, 7, top); P(xT - 2, yT + 7, 2, 2, pele);
    const up = q === 6 ? 0 : 1; P(xT + wT, yT - 7 + up, 2, 8, top); P(xT + wT + (q === 6 ? 0 : 1), yT - 9 + up, 2, 2, pele);
  } else if (q === 12) {                                                      // conjurando: os dois braços erguidos
    P(xT - 2, yT - 7, 2, 8, top); P(xT - 2, yT - 9, 2, 2, pele); P(xT + wT, yT - 7, 2, 8, top); P(xT + wT, yT - 9, 2, 2, pele);
  } else if (q === 8) { P(xT - 2, yT + 1, 2, 7, top); P(xT + wT, yT - 3, 3, 5, top); P(xT + wT + 1, yT - 4, 2, 2, pele); }
  else if (q === 9 || q === 10) { if (lado) { P(10, yT + 2, 4, 3, topS); P(10, yT + 3, 2, 2, pele); } else { P(xT - 2, yT + 1, 2, 7, top); P(13, yT + 5, 4, 3, topS); P(14, yT + 7, 2, 2, pele); } }
  else if (lado) { P(15 - balanco * 2, yT + 1, 3, 7, topS); P(15 - balanco * 2, yT + 8, 3, 2, pele); }
  else { P(xT - 2, yT + 1 + balanco, 2, 7, top); P(xT - 2, yT + 8 + balanco, 2, 2, pele); P(xT + wT, yT + 1 - balanco, 2, 7, topS); P(xT + wT, yT + 8 - balanco, 2, 2, peleS); }
  // cabeça (grande, estilo chibi)
  const yC = 8 + bob, xC = 7;
  P(xC + 1, yC, 16, 20, pele); P(xC, yC + 2, 18, 16, pele); P(xC + 2, yC + 20, 14, 1, peleS);
  P(xC + 15, yC + 3, 2, 14, peleS);
  const longo = pal.penteado === 'longo', rabo = pal.penteado === 'rabo';
  if (dir === 4) {                                                            // costas: cabelo cobre tudo
    P(xC, yC, 18, 18, cab); P(xC + 1, yC + 18, 16, 2, cabS); if (longo) P(xC + 1, yC + 18, 16, 10, cab);
    if (rabo) { P(xC + 7, yC + 17, 4, 9, cab); P(xC + 7, yC + 24, 4, 2, cabS); }
  } else if (dir === 3) {
    P(xC, yC, 18, 17, cab); P(xC, yC + 6, 3, 9, pele); P(xC + 1, yC + 17, 16, 2, cabS); if (longo) P(xC + 4, yC + 17, 14, 10, cab);
    if (rabo) P(xC + 13, yC + 14, 4, 10, cab);
  } else {
    P(xC, yC - 1, 18, 7, cab); P(xC + 1, yC - 2, 16, 2, cab);
    if (dir === 0) { P(xC, yC + 5, 3, 9, cab); P(xC + 15, yC + 5, 3, 9, cab); P(xC + 4, yC + 6, 3, 2, cab); P(xC + 10, yC + 6, 4, 2, cab); if (longo) { P(xC - 1, yC + 10, 3, 16, cab); P(xC + 16, yC + 10, 3, 16, cab); } }
    if (dir === 1) { P(xC + 11, yC + 4, 7, 12, cab); P(xC, yC + 5, 2, 6, cab); P(xC + 3, yC + 6, 3, 2, cab); if (longo) P(xC + 13, yC + 14, 5, 14, cab); if (rabo) P(xC + 17, yC + 8, 3, 8, cab); }
    if (lado) { P(xC + 7, yC + 4, 11, 14, cab); P(xC + 15, yC + 2, 3, 3, cabS); P(xC - 1, yC + 11, 1, 3, pele); if (longo) P(xC + 9, yC + 14, 8, 14, cab); if (rabo) P(xC + 17, yC + 9, 4, 9, cab); }
    P(xC + 2, yC, 6, 1, pal.brilho ?? '#ffffff55');
    const dor = q === 11, bravo = q === 8 || q === 9;
    const olho = (x) => { if (dor) { P(x - 1, yC + 11, 3, 1, pal.olho); P(x, yC + 12, 2, 1, pal.olho); return; } P(x, yC + 10 + (bravo ? 1 : 0), 2, bravo ? 3 : 4, pal.olho); P(x, yC + 10 + (bravo ? 1 : 0), 1, 1, '#ffffff'); if (bravo) P(x - 1, yC + 9, 3, 1, cab); };
    if (dir === 0) { olho(xC + 4); olho(xC + 12); P(xC + 8, yC + 16, 2, dor || bravo ? 2 : 1, peleS); P(xC + 2, yC + 14, 2, 1, '#f29a8a'); P(xC + 14, yC + 14, 2, 1, '#f29a8a'); }
    if (dir === 1) { olho(xC + 2); olho(xC + 8); P(xC + 4, yC + 16, 2, 1, peleS); P(xC + 10, yC + 14, 2, 1, '#f29a8a'); }
    if (lado) { olho(xC + 1); P(xC + 1, yC + 16, 2, 1, peleS); P(xC + 4, yC + 14, 2, 1, '#f29a8a'); }
  }
  // chapéus
  const ch = pal.chapeu;
  if (ch === 'bruxa') {
    P(xC - 3, yC + 2, 24, 3, pal.chapeu_cor); P(xC - 2, yC + 4, 22, 1, pal.chapeu_sombra);
    P(xC + 3, yC - 3, 12, 5, pal.chapeu_cor); P(xC + 5, yC - 7, 8, 4, pal.chapeu_cor); P(xC + 7, yC - 10, 5, 3, pal.chapeu_cor);
    P(xC + (lado || dir === 1 ? 2 : 11), yC - 12, 4, 3, pal.chapeu_cor); P(xC + 3, yC, 12, 2, pal.chapeu_faixa);
  } else if (ch === 'bandana') { P(xC, yC + 1, 18, 3, pal.chapeu_cor); if (costas || lado) { P(xC + (lado ? 17 : 8), yC + 2, 3, 5, pal.chapeu_cor); } }
  else if (ch === 'elmo') { P(xC - 1, yC - 2, 20, 9, pal.chapeu_cor); P(xC - 1, yC + 5, 20, 2, pal.chapeu_sombra); P(xC + 7, yC - 5, 4, 3, pal.chapeu_faixa); if (!costas) P(xC + (lado ? 0 : 1), yC + 7, lado ? 6 : 16, 1, pal.chapeu_sombra); }
  if (!costas) desenharArma(P, dir, q, pal);
}
// Monstro cogumelo (desenho nosso): chapéu laranja com pintas, pé creme com rosto, perninhas; ataca com uma investida.
function desenharCogumelo(c, P, dir, q, pal) {
  const andando = q >= 1 && q <= 4, fase = andando ? q - 1 : 0, lado = dir === 2, costas = dir >= 3;
  let dx = 0, dy = andando && (fase === 0 || fase === 2) ? -2 : (q === 5 ? -1 : 0);
  if (q === 8) dy = 2; if (q === 9) { if (lado) dx = -3; else dy = costas ? -2 : 2; } if (q === 11) dy = 1;
  c.save(); c.translate(dx, dy);
  const cap = pal.tunica, capS = pal.tunica_sombra, pe = pal.pele, peS = pal.pele_sombra, pinta = pal.pinta ?? '#fff3d6';
  // perninhas
  const lev = fase === 0 ? [2, 0] : fase === 2 ? [0, 2] : [0, 0];
  P(11, 43 - lev[0], 4, 3, '#5a3a22'); P(18, 43 - lev[1], 4, 3, '#5a3a22');
  // pé (tronco)
  const xs = lado ? 12 : 10, ws = lado ? 9 : 12;
  P(xs, 31, ws, 13, pe); P(xs + ws - 2, 31, 2, 13, peS); P(xs + 1, 43, ws - 2, 1, peS);
  // rosto no pé
  const dor = q === 11, bravo = q === 8 || q === 9;
  const olho = (x) => { if (dor) { P(x, 34, 1, 1, '#2b2430'); P(x + 1, 35, 1, 1, '#2b2430'); P(x + 2, 34, 1, 1, '#2b2430'); P(x, 36, 1, 1, '#2b2430'); P(x + 2, 36, 1, 1, '#2b2430'); return; } P(x, 34, 2, 3, '#2b2430'); P(x, 34, 1, 1, '#ffffff'); if (bravo) P(x - 1, 33, 3, 1, peS); };
  if (dir === 0) { olho(12); olho(18); P(15, 39, 2, bravo ? 2 : 1, '#8a3a2a'); P(11, 38, 2, 1, '#f29a8a'); P(20, 38, 2, 1, '#f29a8a'); }
  if (dir === 1) { olho(11); olho(16); P(13, 39, 2, 1, '#8a3a2a'); }
  if (lado) { olho(12); P(12, 39, 2, 1, '#8a3a2a'); }
  // chapéu (cúpula)
  const rows = [[11, 10], [9, 14], [7, 18], [6, 20], [5, 22], [4, 24], [4, 24], [3, 26], [3, 26], [3, 26], [3, 26], [4, 24], [5, 22]];
  rows.forEach(([x, w], i) => { P(x, 19 + i, w, 1, i > 10 ? capS : cap); });
  P(6, 21, 4, 2, 'rgba(255,255,255,0.35)');
  const pintas = costas ? [[8, 23], [15, 21], [20, 26], [12, 27]] : lado ? [[6, 24], [13, 21], [19, 25]] : [[7, 25], [14, 21], [21, 24], [17, 28]];
  for (const [x, y] of pintas) { P(x, y, 3, 3, pinta); P(x + 1, y - 1, 1, 1, pinta); }
  c.restore();
}
function contorno(c, W, H, cor) {
  const img = c.getImageData(0, 0, W, H), d = img.data, out = new Uint8ClampedArray(d), [r, g, b] = rgb(cor);
  const a = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3] > 200);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (a(x, y)) continue;
    if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) { const o = (y * W + x) * 4; if (d[o + 3] < 40) { out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255; } }
  }
  c.putImageData(new ImageData(out, W, H), 0, 0);
}
const PALETA = {
  pele: '#f6d3b3', pele_sombra: '#dca988', cabelo: '#7a4a2a', cabelo_sombra: '#5a3420', olho: '#2b2430',
  tunica: '#4f8f4a', tunica_sombra: '#3a6c38', calca: '#d9c49a', sapato: '#5a3a22', cinto: '#6b4a2e',
  chapeu: null, chapeu_cor: '#5b3e8f', chapeu_sombra: '#3e2a63', chapeu_faixa: '#e8c35a', roupa: 'tunica', penteado: 'curto', capa: null,
};
function emoteTex(tipo) {
  return texCanvas(24, 22, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(2, 1, 20, 14); c.fillRect(1, 2, 22, 12); c.fillRect(8, 15, 5, 3); c.fillRect(9, 18, 2, 2);
    contorno(c, 24, 22, '#2b2430');
    c.fillStyle = tipo === 2 ? '#e0405a' : '#2b2430';
    if (tipo === 1) { c.fillRect(11, 3, 3, 7); c.fillRect(11, 11, 3, 2); }                 // !
    else if (tipo === 2) { c.fillRect(7, 4, 4, 3); c.fillRect(13, 4, 4, 3); c.fillRect(6, 6, 12, 3); c.fillRect(8, 9, 8, 2); c.fillRect(10, 11, 4, 2); } // coração
    else if (tipo === 3) { c.fillRect(5, 8, 3, 3); c.fillRect(10, 8, 3, 3); c.fillRect(15, 8, 3, 3); }   // ...
    else if (tipo === 4) { c.fillRect(8, 3, 8, 2); c.fillRect(15, 4, 2, 3); c.fillRect(11, 7, 4, 2); c.fillRect(11, 9, 2, 2); c.fillRect(11, 12, 2, 2); } // ?
  }, true);
}
// número de dano em pixel: branco (normal), amarelo maior (crítico), vermelho (recebido), "Errou" (miss)
function numeroTex(valor, tipo) {
  const txt = tipo === 'miss' ? 'Errou' : String(valor), cor = { normal: '#ffffff', critico: '#ffd23a', recebido: '#ff5a4a', miss: '#d8e4ff' }[tipo] ?? '#ffffff';
  const W = 96, H = 32;
  const t = texCanvas(W, H, (c) => {
    c.font = `bold ${tipo === 'miss' ? 19 : 22}px "Arial Black", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#3a1a10'; for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) c.fillText(txt, W / 2 + ox, H / 2 + oy);
    c.fillStyle = cor; c.fillText(txt, W / 2, H / 2);
    const img = c.getImageData(0, 0, W, H), d = img.data; for (let k = 3; k < d.length; k += 4) d[k] = d[k] > 110 ? 255 : 0; c.putImageData(img, 0, 0); // pixel duro
  }, true);
  return t;
}
let TEX_FAISCA = null;
function faiscaTex() {
  if (TEX_FAISCA) return TEX_FAISCA;
  TEX_FAISCA = texCanvas(32, 32, (c) => {
    c.fillStyle = '#fff6c8'; c.translate(16, 16);
    for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.fillRect(-1, 0, 3, k % 2 ? 9 : 15); }
    c.fillStyle = '#ffffff'; c.fillRect(-4, -4, 8, 8);
  }, true);
  return TEX_FAISCA;
}
function boneco(ctx, s) {
  const pal = { ...PALETA, ...(s.paleta ?? {}) };
  const tx = texCanvas(FW * COLS, FH * LINHAS, (c) => {
    for (let d = 0; d < LINHAS; d++) for (let q = 0; q < COLS; q++) { c.save(); c.translate(q * FW, d * FH); c.beginPath(); c.rect(1, 1, FW - 2, FH - 2); c.clip(); desenharBoneco(c, d, q, pal); c.restore(); }
    contorno(c, FW * COLS, FH * LINHAS, pal.contorno ?? '#2b1d1a');
  }, true);
  tx.repeat.set(1 / COLS, 1 / LINHAS);
  const alt = s.altura ?? 1.7, larg = alt * FW / FH;
  const mat = new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.5, color: hex(s.tinta ?? '#ffffff') });
  const geo = new THREE.PlaneGeometry(larg, alt); geo.translate(0, alt / 2, 0);
  const plano = new THREE.Mesh(geo, mat); plano.renderOrder = 2;
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(larg * 0.42, 20), new THREE.MeshBasicMaterial({ color: '#1a2410', transparent: true, opacity: 0.38, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.scale.y = 0.55; sombra.position.y = 0.03; sombra.renderOrder = 1;
  const emotes = [null, 1, 2, 3, 4].map((k) => (k ? emoteTex(k) : null));
  const bolha = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.57), new THREE.MeshBasicMaterial({ map: emotes[1], transparent: true, alphaTest: 0.5, depthTest: false }));
  bolha.renderOrder = 5; bolha.visible = false;
  // camada da tela (copia a rotação da câmera): barra de vida, barra de conjuração, números de dano, faíscas
  const hud = new THREE.Group();
  const quad = (w, h, cor, ancoraEsq = false) => { const gq = new THREE.PlaneGeometry(w, h); if (ancoraEsq) gq.translate(w / 2, 0, 0); const m = new THREE.Mesh(gq, new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true })); m.renderOrder = 6; hud.add(m); return m; };
  const BW = 0.78, BH = 0.085;
  const barra = s.hp ? { fundo: quad(BW + 0.04, BH + 0.04, '#1c1410'), vazio: quad(BW, BH, '#5a1c18', true), cheio: quad(BW, BH, '#4fd04a', true) } : null;
  if (barra) { barra.fundo.position.set(0, -0.16, 0); barra.vazio.position.set(-BW / 2, -0.16, 0.001); barra.cheio.position.set(-BW / 2, -0.16, 0.002); barra.cheio.renderOrder = barra.vazio.renderOrder = 7; }
  const conj = (s.conjura ?? []).length ? { fundo: quad(BW + 0.04, BH + 0.04, '#1c1410'), cheio: quad(BW, BH, '#4aa8ff', true) } : null;
  if (conj) { conj.fundo.position.set(0, alt + 0.25, 0); conj.cheio.position.set(-BW / 2, alt + 0.25, 0.001); conj.cheio.renderOrder = 7; }
  const danos = (s.dano ?? []).map(([t, v, tipo = 'normal'], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.45), new THREE.MeshBasicMaterial({ map: numeroTex(v, tipo), transparent: true, alphaTest: 0.5, depthTest: false }));
    m.renderOrder = 8; m.visible = false; hud.add(m);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: faiscaTex(), transparent: true, alphaTest: 0.4, depthTest: false }));
    f.renderOrder = 8; f.visible = false; hud.add(f);
    return { t, v, tipo, m, f, lado: i % 2 ? -1 : 1 };
  });
  const g = new THREE.Group(); g.add(plano, sombra, bolha, hud);
  // caminho [x,z] percorrido por comprimento (velocidade constante; virar é instantâneo, como no jogo)
  const pts = s.caminho_pts ?? [[s.pos?.[0] ?? 0, s.pos?.[2] ?? 0], [(s.pos?.[0] ?? 0), (s.pos?.[2] ?? 0) + 0.001]];
  const seg = []; let total = 0; for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(L); total += L; }
  const noCaminho = (u) => {
    let d = clamp(u) * total; for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const k = seg[i] ? clamp(d / seg[i]) : 0; const a = pts[i], b = pts[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, rumo: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } d -= seg[i]; }
  };
  let u = 0, movendo = false, rumoFixo = null, aceno = 0, emote = 0;
  const passada = s.passada ?? 0.55;                    // metros por quadro de caminhada
  const st = { x: 0, z: 0, y: 0, rumo: rad(s.rumo ?? 0) };
  const atualizarPos = () => { const p = noCaminho(u); st.x = p.x; st.z = p.z; st.rumo = movendo || rumoFixo === null ? p.rumo : rad(rumoFixo); st.y = RELEVO.altura(p.x, p.z); g.position.set(p.x, st.y, p.z); };
  if (s.caminho_pts) atualizarPos(); else { if (s.pos) s.pos[1] = RELEVO.altura(s.pos[0], s.pos[2]); g.position.set(...(s.pos ?? [0, 0, 0])); rumoFixo = s.rumo ?? 0; st.x = g.position.x; st.z = g.position.z; st.y = g.position.y; st.rumo = rad(rumoFixo); }
  const vC = new THREE.Vector3(), vR = new THREE.Vector3();
  let travar = 0, tAtual = 0, quadro = 0;
  const DUR_ATQ = s.dur_ataque ?? 0.42;
  const rumoPara = (id) => { const e = ctx.entidades[id]; if (!e) return null; const p = e.obj.position; return Math.atan2(p.x - st.x, p.z - st.z); };
  return {
    obj: g, alvos: { cabeca: bolha },
    props: {
      caminho: (v, vp) => { u = v; movendo = Math.abs(v - (vp ?? v)) > 1e-6; if (s.caminho_pts) atualizarPos(); },
      rumo: (v) => { rumoFixo = v; if (!movendo) st.rumo = rad(v); },
      aceno: (v) => (aceno = v), emote: (v) => (emote = Math.round(v)), travar: (v) => (travar = v),
    },
    tick: (t) => {
      tAtual = t;
      if (!movendo && s.encarar) { const r = rumoPara(s.encarar); if (r !== null) st.rumo = r; }
      const atq = (s.ataques ?? []).find(([ta]) => t >= ta && t < ta + DUR_ATQ);
      const hit = (s.dano ?? []).find(([td, , tp]) => tp !== 'miss' && t >= td && t < td + 0.22);
      const cj = (s.conjura ?? []).find(([a, b]) => t >= a && t < b + 0.25);
      if (atq?.[1]) { const r = rumoPara(atq[1]); if (r !== null) st.rumo = r; }
      if (movendo) quadro = 1 + (Math.floor(u * total / passada) % 4);
      else if (atq) { const k = (t - atq[0]) / DUR_ATQ; quadro = k < 0.3 ? 8 : k < 0.62 ? 9 : 10; }
      else if (hit) quadro = 11;
      else if (cj) quadro = 12;
      else if (aceno > 0.5) quadro = 6 + (Math.floor(t * 4) % 2);
      else quadro = Math.floor(t * 1.6 + (s.seed ?? 0)) % 2 ? 5 : 0;
      // golpe: piscada de cor e leve recuo
      mat.color.set(hit && t - hit[0] < 0.08 ? '#ff8a7a' : (s.tinta ?? '#ffffff'));
      // monstro saltitante
      let y = st.y; if (s.pula && !atq && !hit) y += (movendo ? 0.14 : 0.07) * Math.abs(Math.sin(t * (movendo ? 9 : 4.2) + (s.seed ?? 0)));
      g.position.y = y;
      // vida
      if (barra) { const perdido = (s.dano ?? []).filter(([td, , tp]) => tp !== 'miss' && td <= t).reduce((a, d) => a + d[1], 0); const f = clamp(1 - perdido / s.hp); barra.cheio.scale.x = Math.max(f, 0.0001); barra.cheio.material.color.set(f > 0.5 ? '#4fd04a' : f > 0.25 ? '#f2c23a' : '#e8453a'); }
      if (conj) { const c = (s.conjura ?? []).find(([a, b]) => t >= a && t < b); conj.fundo.visible = conj.cheio.visible = !!c; if (c) conj.cheio.scale.x = Math.max(clamp((t - c[0]) / (c[1] - c[0])), 0.0001); }
      // números de dano: sobem em arco, caem um pouco e somem (1,1 s); crítico maior
      for (const d of danos) {
        const k = (t - d.t) / 1.1, vis = k >= 0 && k < 1; d.m.visible = vis; d.f.visible = d.tipo !== 'miss' && t >= d.t && t < d.t + 0.16;
        if (vis) {
          const esc = (d.tipo === 'critico' ? 1.55 : 1) * (k < 0.08 ? 0.6 + 5 * k : 1);
          d.m.scale.setScalar(esc); d.m.position.set(d.lado * 0.35 * k, alt * 0.75 + 1.1 * k - 0.9 * k * k + 0.25, 0.01);
          d.m.material.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1; d.m.material.alphaTest = k > 0.75 ? 0.02 : 0.5;
        }
        if (d.f.visible) { const kf = (t - d.t) / 0.16; d.f.scale.setScalar(0.6 + kf * 0.9); d.f.position.set(0, alt * 0.5, 0.02); d.f.rotation.z = kf; }
      }
      // morte: pisca e some
      if (s.morte !== undefined) {
        const km = (t - s.morte) / 0.7;
        g.visible = km < 1 && !(km > 0 && Math.floor(t * 14) % 2);
        if (km > 0 && barra) barra.fundo.visible = barra.vazio.visible = barra.cheio.visible = false;
        if (km > 0) for (const d of danos) if (t > d.t + 1.1) d.m.visible = false;
      }
    },
    tickCamera: () => {
      const cam = ctx.camera; vC.set(cam.position.x - st.x, 0, cam.position.z - st.z).normalize();
      const fx = Math.sin(st.rumo), fz = Math.cos(st.rumo);
      const ang = Math.acos(clamp(fx * vC.x + fz * vC.z, -1, 1));
      const linhaA = Math.round(ang / (Math.PI / 4));                          // 0 frente … 4 costas
      vR.set(1, 0, 0).applyQuaternion(cam.quaternion);
      const paraDireita = fx * vR.x + fz * vR.z > 0.01;
      tx.offset.set(quadro / COLS, 1 - (linhaA + 1) / LINHAS);
      // o lado desenhado olha para a esquerda da tela; virado para a direita → espelha (exceto frente/costas)
      plano.scale.x = paraDireita && linhaA > 0 && linhaA < 4 ? -1 : 1;
      if (travar > 0.5) { plano.quaternion.setFromEuler(new THREE.Euler(0, rad(s.travar_rumo ?? 0), 0)); }
      else plano.quaternion.copy(cam.quaternion);
      hud.quaternion.copy(cam.quaternion);
      bolha.visible = emote > 0 && g.visible; if (emote > 0) { bolha.material.map = emotes[emote]; bolha.position.set(0, alt + 0.45 + 0.04 * Math.sin(tAtual * 6), 0); bolha.quaternion.copy(cam.quaternion); }
    },
  };
}

// ---------------------------------------------------------------- magia: círculo no chão + raios do céu
// pos [x,z], raio, t0 (círculo aparece), golpes [t, ...] (cada raio), duração de cada raio 0,14 s.
function texCirculo(cor) {
  return texCanvas(256, 256, (c, W) => {
    const r = rng(17); c.translate(W / 2, W / 2); c.strokeStyle = cor; c.fillStyle = cor;
    for (const [rr, lw] of [[124, 4], [112, 2], [74, 3], [64, 1.5]]) { c.lineWidth = lw; c.beginPath(); c.arc(0, 0, rr, 0, 7); c.stroke(); }
    c.lineWidth = 2.5; c.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * 4 * Math.PI / 6 * 1.0; const p = [Math.cos(k * Math.PI * 4 / 6) * 110, Math.sin(k * Math.PI * 4 / 6) * 110]; k ? c.lineTo(...p) : c.moveTo(...p); } c.stroke();
    c.beginPath(); for (let k = 0; k <= 6; k++) { const p = [Math.cos(k * Math.PI * 4 / 6 + Math.PI / 3) * 110, Math.sin(k * Math.PI * 4 / 6 + Math.PI / 3) * 110]; k ? c.lineTo(...p) : c.moveTo(...p); } c.stroke();
    for (let k = 0; k < 28; k++) { c.save(); c.rotate(k / 28 * Math.PI * 2); c.translate(0, -93); for (let j = 0; j < 3; j++) c.fillRect((r() - 0.5) * 8, (r() - 0.5) * 10, 2 + r() * 3, 2 + r() * 5); c.restore(); }
  });
}
function texRaio(seed) {
  return texCanvas(64, 512, (c, W, H) => {
    const r = rng(seed);
    const caminho = () => { const p = [[W / 2, 0]]; let x = W / 2; for (let y = 24; y <= H; y += 24) { x = clamp(x + (r() - 0.5) * 26, 8, W - 8); p.push([x, y]); } return p; };
    const p = caminho();
    for (const [lw, cor] of [[14, 'rgba(90,150,255,0.25)'], [7, 'rgba(150,200,255,0.6)'], [3, '#ffffff']]) { c.strokeStyle = cor; c.lineWidth = lw; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    c.strokeStyle = 'rgba(180,220,255,0.8)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const [x0, y0] = p[2 + (r() * (p.length - 4) | 0)]; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + (r() - 0.5) * 40, y0 + 30 + r() * 30); c.stroke(); }
  });
}
function magiaRaio(ctx, s) {
  const g = new THREE.Group(), [cx, cz] = s.centro ?? [0, 0], R = s.raio ?? 2, y0 = RELEVO.altura(cx, cz) + 0.04;
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const circ = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshBasicMaterial({ map: texCirculo('#9fd8ff'), ...add, color: '#7fc4ff' }));
  circ.rotation.x = -Math.PI / 2; circ.position.set(cx, y0, cz); circ.renderOrder = 3; g.add(circ);
  const brilho = new THREE.Mesh(new THREE.CircleGeometry(R * 1.05, 40), new THREE.MeshBasicMaterial({ color: '#2a6dff', ...add, opacity: 0.0 }));
  brilho.rotation.x = -Math.PI / 2; brilho.position.set(cx, y0 - 0.01, cz); g.add(brilho);
  const golpes = s.golpes ?? [], r = rng(s.seed ?? 3);
  const raios = golpes.flatMap((tg, i) => (s.alvos ?? [[cx, cz]]).map((p, j) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 12), new THREE.MeshBasicMaterial({ map: texRaio(i * 7 + j + 1), ...add }));
    m.geometry.translate(0, 6, 0); m.position.set(p[0] + (r() - 0.5) * 0.3, RELEVO.altura(p[0], p[1]), p[1] + (r() - 0.5) * 0.3); m.renderOrder = 9; m.visible = false; g.add(m);
    return { t: tg + j * 0.03, m };
  }));
  const luz = new THREE.PointLight('#9cc8ff', 0, 14, 2); luz.position.set(cx, 3, cz); g.add(luz);
  const fim = (golpes.at(-1) ?? s.t0) + 0.6;
  return {
    obj: g,
    tick: (t) => {
      const k = (t - s.t0) / 0.3, on = t >= s.t0 && t < fim + 0.4;
      circ.visible = brilho.visible = on;
      if (on) {
        const esc = clamp(k) * (t > fim ? clamp(1 - (t - fim) / 0.4) : 1);
        circ.scale.setScalar(Math.max(esc, 0.001)); circ.rotation.z = t * 0.9; circ.material.opacity = 0.85 * esc;
        brilho.material.opacity = 0.18 * esc + 0.05 * Math.sin(t * 9);
      }
      let flash = 0;
      for (const ra of raios) { const d = t - ra.t; ra.m.visible = d >= 0 && d < 0.14; if (ra.m.visible) { ra.m.material.opacity = 1 - d / 0.14; ra.m.scale.x = 1 + d * 3; flash = Math.max(flash, 1 - d / 0.14); } }
      luz.intensity = 60 * flash;
    },
    tickCamera: () => { for (const ra of raios) if (ra.m.visible) { const c = ctx.camera.position; ra.m.rotation.y = Math.atan2(c.x - ra.m.position.x, c.z - ra.m.position.z); } },
  };
}

// ---------------------------------------------------------------- subida de nível: coluna de luz dourada + texto
function subirNivel(ctx, s) {
  const g = new THREE.Group(), add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const tc = texCanvas(64, 256, (c, W, H) => { const r = rng(5); const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(0.6, 'rgba(255,215,110,0.55)'); gr.addColorStop(1, 'rgba(255,240,180,0.9)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(255,255,230,0.7)'; c.fillRect(r() * W, r() * H, 2, 6 + r() * 20); } });
  tc.wrapS = tc.wrapT = THREE.RepeatWrapping;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 4, 24, 1, true), new THREE.MeshBasicMaterial({ map: tc, side: THREE.DoubleSide, ...add }));
  col.position.y = 2; g.add(col);
  const anel = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 40), new THREE.MeshBasicMaterial({ color: '#ffd76a', ...add, side: THREE.DoubleSide })); anel.rotation.x = -Math.PI / 2; anel.position.y = 0.05; g.add(anel);
  const txt = texCanvas(256, 64, (c, W, H) => { c.font = 'bold 40px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#5a2a08'; for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [3, 3]]) c.fillText(s.texto ?? 'NÍVEL 2!', W / 2 + ox, H / 2 + oy); const gr = c.createLinearGradient(0, 10, 0, 54); gr.addColorStop(0, '#fff6b0'); gr.addColorStop(1, '#ffb52e'); c.fillStyle = gr; c.fillText(s.texto ?? 'NÍVEL 2!', W / 2, H / 2); });
  const rot = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: txt, transparent: true, depthTest: false })); rot.renderOrder = 9; g.add(rot);
  const luz = new THREE.PointLight('#ffd27a', 0, 8, 2); luz.position.y = 1.5; g.add(luz);
  const [px, pz] = s.centro ?? [0, 0]; g.position.set(px, RELEVO.altura(px, pz), pz);
  const D = 2.4;
  return {
    obj: g,
    tick: (t) => {
      const k = (t - s.t0) / D, on = k >= 0 && k < 1; g.visible = on; if (!on) { luz.intensity = 0; return; }
      const a = k < 0.12 ? k / 0.12 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      col.material.opacity = 0.55 * a; col.scale.set(1, clamp(k / 0.12), 1); col.position.y = 2 * clamp(k / 0.12); tc.offset.y = -t * 0.8;
      anel.scale.setScalar(1 + k * 3.5); anel.material.opacity = 1 - k;
      rot.position.y = 2.3 + k * 0.6; rot.material.opacity = a; rot.scale.setScalar(k < 0.1 ? 0.5 + k * 5 : 1);
      luz.intensity = 25 * a;
    },
    tickCamera: () => { rot.quaternion.copy(ctx.camera.quaternion); },
  };
}

export const PECAS_CENARIO2D = {
  terreno_pintado: terreno, agua_pintada: agua, casa_pintada: casa, arvore_pintada: arvore,
  fonte_pintada: fonte, barraca, tufos, boneco_sprite: boneco, magia_raio: magiaRaio, subir_nivel: subirNivel,
};
