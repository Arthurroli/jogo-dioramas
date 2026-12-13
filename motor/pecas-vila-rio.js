// Vila à beira do rio, noite de verão (Claude, 04/12/2026) — reconstrução do clima de um clipe "cozy game" do X
// (@wherewatergoes). Peças próprias, nada copiado. Só acréscimo; registrado no fim de objetos.js.
// vr_casa (madeira + telha cerâmica, janelas quentes, chaminé com fumaça) · vr_arvore (copa redonda em bolhas)
// vr_margem (barranco de pedra do rio) · vr_pedras · vr_tufos (grama + flores lilás) · vr_vagalumes · vr_lanterna
// (lampião no chão ou carregado seguindo os `pontos` de um ator com `caminho`). Posição em `em` [x, z]; chão em CHAO.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, spline } from './util.js';
import { RELEVO } from './pecas-rio.js';

const CHAO = 3.06;
// s.relevo: true → a peça assenta no relevo do rio_terreno (RELEVO.altura) em vez do chão plano CHAO (acréscimo 04/12).
const Y = (s, x, z) => (s.relevo ? RELEVO.altura(x, z) : CHAO);
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
const brilho = (cor) => new THREE.MeshBasicMaterial({ color: cor, toneMapped: false });
const caixa = (pai, mat, x, y, z, w, h, d) => { const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); pai.add(m); return m; };
function tex(w, h, pintar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let TX = null;
function texturas() {
  if (TX) return TX;
  const tabuas = tex(256, 256, (g, W, H) => { const r = rng(11); g.fillStyle = '#8a6a4e'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) { const v = 0.85 + r() * 0.3; g.fillStyle = `rgb(${138 * v | 0},${106 * v | 0},${78 * v | 0})`; g.fillRect(0, y, W, 30);
      g.fillStyle = 'rgba(40,26,16,0.7)'; g.fillRect(0, y + 30, W, 2); for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(60,40,25,${0.1 + r() * 0.15})`; g.fillRect(r() * W, y + r() * 28, 20 + r() * 60, 1); } } });
  const telha = tex(256, 256, (g, W, H) => { g.fillStyle = '#3a1416'; g.fillRect(0, 0, W, H); const r = rng(12);
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) { const x = col * 32 + (row % 2) * 16, y = row * 32, v = 0.85 + r() * 0.3;
      const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, `rgb(${92 * v | 0},${30 * v | 0},${34 * v | 0})`); gr.addColorStop(0.5, `rgb(${150 * v | 0},${58 * v | 0},${60 * v | 0})`); gr.addColorStop(1, `rgb(${70 * v | 0},${22 * v | 0},${28 * v | 0})`);
      g.fillStyle = gr; for (const ox of [0, -W]) { g.beginPath(); g.moveTo(x + ox + 2, y); g.lineTo(x + ox + 30, y); g.lineTo(x + ox + 30, y + 26); g.quadraticCurveTo(x + ox + 16, y + 34, x + ox + 2, y + 26); g.closePath(); g.fill(); } } });
  const pedra = tex(256, 256, (g, W, H) => { const r = rng(13); g.fillStyle = '#6f7480'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { const v = 0.75 + r() * 0.45; g.fillStyle = `rgb(${120 * v | 0},${124 * v | 0},${134 * v | 0})`; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 22, 8 + r() * 14, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,32,40,0.6)'; g.lineWidth = 2; g.stroke(); } });
  const fumaca = tex(128, 128, (g, W, H) => { const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); }, false);
  const poca = tex(256, 256, (g, W, H) => { const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(255,170,80,0.9)'); rg.addColorStop(0.35, 'rgba(255,130,50,0.35)'); rg.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); }, false);
  const ponto = tex(64, 64, (g) => { const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,230,0.6)'); rg.addColorStop(1, 'rgba(255,255,200,0)'); g.fillStyle = rg; g.fillRect(0, 0, 64, 64); }, false);
  return (TX = { tabuas, telha, pedra, fumaca, poca, ponto });
}
// deforma levemente uma geometria (copas, pedras) para não parecer primitiva
function amassar(geo, r, f) { const p = geo.attributes.position, v = new THREE.Vector3(), mapa = new Map();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; if (!mapa.has(k)) mapa.set(k, 1 + (r() - 0.5) * f); v.multiplyScalar(mapa.get(k)); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo; }

export const PECAS_VILA_RIO = {
  // Chão de grama à noite com trilhas de terra clara. s.area [x0, x1, z0, z1] · s.cor (grama) · s.cor2 (campo aberto)
  // s.manchas [[x, z, raio]] (grama mais verde perto das casas) · s.trilhas [[pts, largura]] · s.seed
  vr_chao(ctx, s) {
    const [x0, x1, z0, z1] = s.area ?? [0, 40, -40, 20], W = x1 - x0, D = z1 - z0, S = Math.min(48, 4096 / Math.max(W, D));
    const X = (x) => (x - x0) * S, Z = (z) => (z - z0) * S;
    const mapa = tex(Math.round(W * S), Math.round(D * S), (g, w, h) => {
      const r = rng(s.seed ?? 91); g.fillStyle = s.cor2 ?? '#56628e'; g.fillRect(0, 0, w, h);
      g.save(); g.filter = `blur(${Math.round(S * 1.2)}px)`;
      for (const [x, z, R] of s.manchas ?? []) { g.fillStyle = s.cor ?? '#3f6a62'; g.beginPath(); g.ellipse(X(x), Z(z), R * S, R * S * 0.85, r() * 3, 0, 7); g.fill(); }
      g.restore();
      for (let i = 0; i < W * D * 2.2; i++) { const x = r() * w, y = r() * h, e = S * (0.15 + r() * 0.9); g.fillStyle = r() < 0.5 ? `rgba(20,30,60,${0.05 + r() * 0.08})` : `rgba(170,190,230,${0.03 + r() * 0.06})`; g.beginPath(); g.ellipse(x, y, e, e * (0.3 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
      g.lineCap = 'round'; g.lineJoin = 'round';
      const curva = (pts) => { g.beginPath(); g.moveTo(X(pts[0][0]), Z(pts[0][1])); for (let k = 1; k < pts.length - 1; k++) { const mx = (pts[k][0] + pts[k + 1][0]) / 2, mz = (pts[k][1] + pts[k + 1][1]) / 2; g.quadraticCurveTo(X(pts[k][0]), Z(pts[k][1]), X(mx), Z(mz)); } const u = pts.at(-1); g.lineTo(X(u[0]), Z(u[1])); g.stroke(); };
      for (const [pts, lw = 1] of s.trilhas ?? []) for (const [k, cor] of [[1.5, 'rgba(40,50,80,0.25)'], [1.0, 'rgba(150,134,128,0.9)'], [0.6, 'rgba(188,168,152,0.75)']]) { g.strokeStyle = cor; g.lineWidth = lw * k * S; curva(pts); }
      for (const [pts, lw = 1] of s.trilhas ?? []) for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], n = Math.hypot(bx - ax, bz - az) * 40 * lw;
        for (let i = 0; i < n; i++) { const u = r(), x = ax + (bx - ax) * u + (r() - 0.5) * lw * 0.9, z = az + (bz - az) * u + (r() - 0.5) * lw * 0.9; g.fillStyle = r() < 0.5 ? 'rgba(110,92,90,0.35)' : 'rgba(220,200,180,0.3)'; g.fillRect(X(x), Z(z), S * 0.06, S * 0.05); } }
    }, false);
    const pa = s.relevo ? (s.passo ?? 0.5) : 0, geo = pa ? new THREE.PlaneGeometry(W, D, Math.round(W / pa), Math.round(D / pa)) : new THREE.PlaneGeometry(W, D); geo.rotateX(-Math.PI / 2);
    if (pa) { const p = geo.attributes.position, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (let i = 0; i < p.count; i++) p.setY(i, RELEVO.altura(p.getX(i) + cx, p.getZ(i) + cz) + 0.02); geo.computeVertexNormals(); }
    const mat = new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.92 }); if (pa) Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = sombra(new THREE.Mesh(geo, mat), false, true); m.position.set((x0 + x1) / 2, pa ? 0 : CHAO, (z0 + z1) / 2);
    return { obj: m, props: {} };
  },

  // Casa de madeira com telhado de telha cerâmica. s.em · s.largura · s.fundo · s.altura · s.giro (fachada +z) · s.tinta (parede)
  // s.telha (cor) · s.luz · s.fumaca (true) · s.janelas_apagadas [índices] · s.seed
  vr_casa(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 31), [cx, cz] = s.em ?? [0, 0], L = s.largura ?? 3.4, F = s.fundo ?? 3.0, A = s.altura ?? 2.0, P = L * 0.42;
    g.position.set(cx, Y(s, cx, cz), cz); g.rotation.y = THREE.MathUtils.degToRad(s.giro ?? 0);
    const tb = T.tabuas.clone(); tb.repeat.set(L / 1.6, A / 1.4); tb.needsUpdate = true;
    const parede = new THREE.MeshStandardMaterial({ map: tb, color: s.tinta ?? '#ffffff', roughness: 0.9 }), escuro = new THREE.MeshStandardMaterial({ color: '#2a1c16', roughness: 0.9 });
    const moldura = new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.8 }), fz = F / 2;
    caixa(g, parede, 0, A / 2, 0, L, A, F);
    caixa(g, new THREE.MeshStandardMaterial({ map: T.pedra, roughness: 0.95 }), 0, 0.12, 0, L + 0.12, 0.26, F + 0.12); // embasamento
    const tri = new THREE.Shape([new THREE.Vector2(-L / 2, 0), new THREE.Vector2(L / 2, 0), new THREE.Vector2(0, P)]);
    for (const zz of [fz - 0.1, -fz]) { const fr = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), parede)); fr.position.set(0, A, zz); g.add(fr); }
    // telhado: duas águas com telha, beiral fundo, cumeeira arredondada
    const meia = Math.hypot(L / 2 + 0.4, P + 0.18), ang = Math.atan2(P + 0.18, L / 2 + 0.4);
    const tl = T.telha.clone(); tl.repeat.set(meia / 0.9, (F + 0.7) / 0.9); tl.needsUpdate = true;
    const telhaM = new THREE.MeshStandardMaterial({ map: tl, color: s.telha ?? '#ffffff', roughness: 0.75 });
    for (const sx of [-1, 1]) { const lado = new THREE.Group(); lado.position.set(sx * (L / 4 + 0.1), A + P / 2 + 0.04, 0); lado.rotation.z = -sx * ang; g.add(lado);
      const m = sombra(new THREE.Mesh(new RoundedBoxGeometry(meia + 0.06, 0.14, F + 0.7, 2, 0.05), telhaM)); lado.add(m); }
    const cume = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, F + 0.75, 10), new THREE.MeshStandardMaterial({ color: new THREE.Color(s.telha ?? '#ffffff').multiply(new THREE.Color('#7a2a2e')), roughness: 0.7 })));
    cume.rotation.x = Math.PI / 2; cume.position.y = A + P + 0.2; g.add(cume);
    // janelas quentes com moldura em cruz e floreira
    const janelas = [], apagadas = new Set(s.janelas_apagadas ?? []);
    const janela = (x, y, z, ry, w = 0.55, h = 0.66) => { const j = new THREE.Group(); j.position.set(x, y, z); j.rotation.y = ry; g.add(j);
      const acesa = !apagadas.has(janelas.length), m = acesa ? brilho('#ffb35c') : new THREE.MeshStandardMaterial({ color: '#1c2236', roughness: 0.3 });
      const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); v.position.z = 0.012; j.add(v); janelas.push({ m, acesa, f: r() * 6 });
      caixa(j, moldura, 0, 0, 0.03, 0.04, h, 0.03); caixa(j, moldura, 0, 0, 0.03, w, 0.04, 0.03);
      for (const [dx, dy, ww, hh] of [[-w / 2, 0, 0.06, h + 0.06], [w / 2, 0, 0.06, h + 0.06], [0, h / 2, w + 0.06, 0.06], [0, -h / 2, w + 0.14, 0.07]]) caixa(j, moldura, dx, dy, 0.03, ww, hh, 0.06);
      const fl = caixa(j, escuro, 0, -h / 2 - 0.08, 0.1, w + 0.1, 0.12, 0.16);
      for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05 + r() * 0.03, 6, 4), new THREE.MeshStandardMaterial({ color: r() < 0.5 ? '#b98ae6' : '#5d8f6a', roughness: 0.8 })); b.position.set(-w / 2 + 0.05 + k * (w / 4.4), -h / 2 + 0.0, 0.12); j.add(b); } };
    janela(-L * 0.27, A * 0.55, fz, 0); janela(L * 0.27, A * 0.55, fz, 0);
    for (const sx of [-1, 1]) janela(sx * L / 2, A * 0.55, 0, sx * Math.PI / 2, 0.5, 0.6);
    janela(0, -100, -fz, Math.PI); // fundo (fora de vista, só para manter os índices estáveis)
    // porta e degrau
    caixa(g, new THREE.MeshStandardMaterial({ color: s.porta ?? '#3d5a6e', roughness: 0.6 }), 0, 0.64, fz + 0.03, 0.62, 1.22, 0.05);
    caixa(g, moldura, 0, 1.28, fz + 0.04, 0.76, 0.06, 0.07);
    caixa(g, new THREE.MeshStandardMaterial({ map: T.pedra, roughness: 0.95 }), 0, 0.06, fz + 0.32, 0.95, 0.12, 0.5);
    const lant = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.1), brilho('#ffcf8a')); lant.position.set(-0.52, 1.18, fz + 0.08); g.add(lant);
    // chaminé de pedra + fumaça
    const pd = T.pedra.clone(); pd.repeat.set(1, 3); pd.needsUpdate = true;
    const chX = L * 0.24, chZ = -F * 0.15, chH = P * 0.9 + 0.7, ch = caixa(g, new THREE.MeshStandardMaterial({ map: pd, roughness: 0.95 }), chX, A + P * 0.55 + chH / 2 - 0.35, chZ, 0.42, chH, 0.42);
    const bocaY = ch.position.y + chH / 2 + 0.05; caixa(g, escuro, chX, bocaY - 0.04, chZ, 0.5, 0.08, 0.5);
    const fum = []; if (s.fumaca !== false) for (let i = 0; i < 16; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.fumaca, color: '#c6cbe0', transparent: true, opacity: 0, depthWrite: false, fog: false })); m.renderOrder = 6; g.add(m); fum.push({ m, f: i / 16, w: r() * 6 }); }
    const I = (s.luz ?? 2.4) * ctx.multLuz, luzF = new THREE.PointLight('#ffa552', I, 6, 2); luzF.position.set(0, 1.0, fz + 0.8); g.add(luzF);
    const luzL = new THREE.PointLight('#ffa552', I * 0.4, 3.5, 2); luzL.position.set(L / 2 + 0.6, 1.0, 0); g.add(luzL);
    return { obj: g, props: {}, tick(t) {
      const tr = 0.92 + 0.05 * Math.sin(t * 6.1 + cx) + 0.03 * Math.sin(t * 15.7 + cz); luzF.intensity = I * tr;
      for (const j of janelas) if (j.acesa) { const k = tr * 1.12 * (0.97 + 0.03 * Math.sin(t * 3 + j.f)); j.m.color.setRGB(1.0 * k, 0.68 * k, 0.34 * k); }
      for (const p of fum) { const u = (t * 0.09 + p.f) % 1; p.m.position.set(chX + u * 0.7 + 0.15 * Math.sin(t * 0.6 + p.w), bocaY + u * 2.6, chZ - u * 0.25); const sc = 0.2 + u * 0.95; p.m.scale.set(sc, sc, 1); p.m.material.opacity = 0.15 * Math.min(1, u * 5) * (1 - u); }
    } };
  },

  // Árvore de copa redonda feita de bolhas. s.em · s.altura · s.raio · s.cor · s.cor2 (sombra da copa) · s.seed
  vr_arvore(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 41), [x, z] = s.em ?? [0, 0], H = s.altura ?? 4, R = s.raio ?? H * 0.38;
    g.position.set(x, Y(s, x, z), z); g.rotation.y = r() * 6.28;
    const tronco = sombra(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.09, R * 0.15, H * 0.6, 8), new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.95 }))); tronco.position.y = H * 0.3; g.add(tronco);
    const c1 = new THREE.Color(s.cor ?? '#4f7f78'), c2 = new THREE.Color(s.cor2 ?? c1.clone().multiplyScalar(0.6));
    const n = s.bolhas ?? 9;
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), d = i === 0 ? 0 : R * (0.35 + r() * 0.4), rr = R * (i === 0 ? 0.78 : 0.42 + r() * 0.25), y = H * 0.68 + (i === 0 ? 0 : (r() - 0.35) * R * 0.8);
      const geo = amassar(mergeVertices(new THREE.IcosahedronGeometry(rr, 4)), r, 0.1), cor = c1.clone().lerp(c2, y < H * 0.62 ? 0.7 : r() * 0.4);
      const b = sombra(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85 }))); b.position.set(Math.cos(a) * d, y, Math.sin(a) * d); g.add(b); }
    return { obj: g, props: {}, tick(t) { g.rotation.z = 0.006 * Math.sin(t * 0.8 + x); } };
  },

  // Barranco de pedra entre o chão e o rio. s.pontos [[x, z]...] ao longo da borda · s.queda (m até a água) · s.seed
  vr_margem(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 51), pts = s.pontos ?? [[0, -30], [0, 30]], Q = s.queda ?? 0.9;
    const pd = T.pedra.clone(); pd.repeat.set(1.5, 1.5); pd.needsUpdate = true; const mat = new THREE.MeshStandardMaterial({ map: pd, color: s.cor ?? '#b8c0d8', roughness: 0.9 });
    for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], Lg = Math.hypot(bx - ax, bz - az), n = Math.ceil(Lg / 0.55);
      for (let i = 0; i < n; i++) { const u = (i + r() * 0.5) / n, px = ax + (bx - ax) * u, pz = az + (bz - az) * u, rr = (0.35 + r() * 0.35) * (s.tamanho ?? 1);
        if (s.relevo) { // pedras espalhadas na encosta do rio_terreno: e metros da borda para o lado do rio (s.lado -1 = rio em -x) · s.rampa
          for (let k2 = 0; k2 < (s.camadas ?? 3); k2++) { const e = r() * (s.rampa ?? 1.5), x = px + (s.lado ?? -1) * e + (r() - 0.5) * 0.3, z = pz + (r() - 0.5) * 0.5, q = rr * (0.6 + r() * 0.6);
            const m = sombra(new THREE.Mesh(amassar(new THREE.DodecahedronGeometry(q, 1), r, 0.3), mat)); m.scale.y = 0.7 + r() * 0.4; m.position.set(x, RELEVO.altura(x, z) + q * 0.15, z); m.rotation.set(r() * 3, r() * 3, r() * 3); g.add(m); }
          continue; }
        const m = sombra(new THREE.Mesh(amassar(new THREE.DodecahedronGeometry(rr, 1), r, 0.3), mat)); m.scale.y = 0.8 + r() * 0.6; m.position.set(px + (r() - 0.5) * 0.4, CHAO - Q * (0.2 + r() * 0.7), pz); m.rotation.set(r() * 3, r() * 3, r() * 3); g.add(m);
        if (r() < 0.6) { const t2 = sombra(new THREE.Mesh(amassar(new THREE.DodecahedronGeometry(rr * 0.6, 1), r, 0.3), mat)); t2.position.set(px + (r() - 0.2) * 0.6, CHAO - 0.05, pz + (r() - 0.5) * 0.5); g.add(t2); } } }
    return { obj: g, props: {} };
  },

  // Pedras soltas claras. s.lista [[x, z, raio]]
  vr_pedras(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 61), mat = new THREE.MeshStandardMaterial({ color: s.cor ?? '#c9cfe0', roughness: 0.85 });
    for (const [x, z, rr = 0.4] of s.lista ?? []) { const m = sombra(new THREE.Mesh(amassar(new THREE.DodecahedronGeometry(rr, 1), r, 0.25), mat)); m.scale.y = 0.65; m.position.set(x, Y(s, x, z) + rr * 0.25, z); m.rotation.y = r() * 6; g.add(m); }
    return { obj: g, props: {} };
  },

  // Tufos de grama e flores (instanciados). s.area [x0, x1, z0, z1] · s.n · s.flores (fração com flor) · s.cor · s.cor_flor
  // s.evitar [[x, z, raio]] · s.trilhas [[pts, largura]] (não nasce na trilha) · s.seed
  vr_tufos(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 71), [x0, x1, z0, z1] = s.area ?? [0, 20, -20, 10], N = s.n ?? 900, ev = s.evitar ?? [], tr = s.trilhas ?? [];
    const dseg = (px, pz, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return Math.hypot(px - ax - u * dx, pz - az - u * dz); };
    const livre = (x, z) => !ev.some(([ex, ez, er]) => Math.hypot(x - ex, z - ez) < er) && !tr.some(([p, w]) => p.slice(0, -1).some((a, i) => dseg(x, z, a, p[i + 1]) < w / 2 + 0.25));
    const folha = new THREE.ConeGeometry(0.035, 1, 4); folha.translate(0, 0.5, 0);
    const lam = new THREE.InstancedMesh(folha, new THREE.MeshStandardMaterial({ color: s.cor ?? '#3c5f62', roughness: 0.9 }), N * 5); lam.castShadow = false; lam.receiveShadow = true;
    const flor = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), new THREE.MeshStandardMaterial({ color: s.cor_flor ?? '#b48cff', emissive: s.cor_flor ?? '#b48cff', emissiveIntensity: 0.35, roughness: 0.6 }), N * 4);
    const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
    let nl = 0, nf = 0;
    for (let i = 0; i < N * 3 && nl < N * 5 - 5; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (!livre(x, z)) continue; const h = 0.25 + r() * 0.35;
      for (let k = 0; k < 5; k++) { E.set((r() - 0.5) * 0.8, r() * 6, (r() - 0.5) * 0.8); Qt.setFromEuler(E); S.set(1, h * (0.6 + r() * 0.6), 1); V.set(x + (r() - 0.5) * 0.12, Y(s, x, z), z + (r() - 0.5) * 0.12); lam.setMatrixAt(nl++, M.compose(V, Qt, S)); }
      if (r() < (s.flores ?? 0.25)) for (let k = 0; k < 3 && nf < N * 4; k++) { V.set(x + (r() - 0.5) * 0.2, Y(s, x, z) + h * (0.7 + r() * 0.5), z + (r() - 0.5) * 0.2); S.setScalar(0.7 + r() * 0.6); flor.setMatrixAt(nf++, M.compose(V, Qt.identity(), S)); }
      if (nl >= N * 5 - 5) break; }
    lam.count = nl; flor.count = nf; g.add(lam, flor);
    return { obj: g, props: {} };
  },

  // Vagalumes / pontinhos de luz subindo devagar e piscando. s.n · s.area [x0, x1, z0, z1] · s.altura [y0, y1] · s.cor · s.tamanho · s.seed
  vr_vagalumes(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 81), N = s.n ?? 160, [x0, x1, z0, z1] = s.area ?? [0, 20, -20, 10], [y0, y1] = s.altura ?? [0.2, 3];
    const base = [], pos = new Float32Array(N * 3), cor = new Float32Array(N * 3), c = new THREE.Color(s.cor ?? '#fff6c8');
    for (let i = 0; i < N; i++) base.push({ x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), y: r(), v: 0.04 + r() * 0.06, f: r() * 6.28, w: 0.6 + r() * 1.4, p: 1.5 + r() * 3 });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: T.ponto, size: s.tamanho ?? 0.18, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    pts.renderOrder = 8; pts.frustumCulled = false;
    const tick = (t) => { for (let i = 0; i < N; i++) { const b = base[i], u = (b.y + t * b.v / (y1 - y0)) % 1;
      pos[i * 3] = b.x + 0.35 * Math.sin(t * 0.5 * b.w + b.f); pos[i * 3 + 1] = CHAO + y0 + u * (y1 - y0); pos[i * 3 + 2] = b.z + 0.35 * Math.cos(t * 0.4 * b.w + b.f);
      const k = Math.max(0, Math.sin(t * 6.28 / b.p + b.f)) ** 2 * Math.min(1, u * 4, (1 - u) * 4) * (s.forca ?? 1.6); cor[i * 3] = c.r * k; cor[i * 3 + 1] = c.g * k; cor[i * 3 + 2] = c.b * k; }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; };
    tick(0);
    return { obj: pts, props: {}, tick };
  },

  // Lampião com poça de luz quente no chão. Parado: s.em [x, z]. Carregado: s.pontos (iguais aos do ator) + s.de/s.ate (s)
  // na mesma janela linear do `caminho` do ator; s.lado (m para a direita do andar). s.intensidade · s.alcance · s.sombra
  vr_lanterna(ctx, s) {
    const T = texturas(), g = new THREE.Group(), ferro = new THREE.MeshStandardMaterial({ color: '#1d1b1a', metalness: 0.5, roughness: 0.5 }), carregada = !!s.pontos;
    const corpo = new THREE.Group(); g.add(corpo);
    const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), brilho('#ffc070')); corpo.add(vidro);
    for (const y of [-0.1, 0.1]) caixa(corpo, ferro, 0, y, 0, 0.17, 0.03, 0.17);
    const alca = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 10, Math.PI), ferro); alca.position.y = 0.12; corpo.add(alca);
    const I = (s.intensidade ?? 3) * ctx.multLuz, luz = new THREE.PointLight('#ffa04a', I, s.alcance ?? 5, 2); corpo.add(luz);
    if (s.sombra) { luz.castShadow = true; luz.shadow.mapSize.set(1024, 1024); luz.shadow.bias = -0.004; }
    const poca = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.poca, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: s.poca ?? 0.55, toneMapped: false }));
    poca.rotation.x = -Math.PI / 2; poca.scale.setScalar(s.raio_poca ?? 3.2); poca.renderOrder = 3; g.add(poca);
    const alt = carregada ? 0.78 : 0.11;
    const colocar = (x, z, dirx = 0, dirz = 1) => { const L = s.lado ?? 0.32, nx = -dirz, nz = dirx; corpo.position.set(x + nx * L + dirx * 0.12, CHAO + alt, z + nz * L + dirz * 0.12); poca.position.set(corpo.position.x, CHAO + 0.02, corpo.position.z); };
    if (!carregada) { const [x, z] = s.em ?? [0, 0]; colocar(x, z); }
    return { obj: g, props: {}, tick(t) {
      luz.intensity = I * (0.94 + 0.04 * Math.sin(t * 9.1) + 0.02 * Math.sin(t * 23));
      if (!carregada) return;
      const a = s.de ?? 0, b = s.ate ?? 10, u = Math.max(0, Math.min(1, (t - a) / (b - a))), p = spline(s.pontos, u), q = spline(s.pontos, Math.min(1, u + 0.01)), p0 = spline(s.pontos, Math.max(0, u - 0.01));
      let dx = q[0] - p0[0], dz = q[1] - p0[1]; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
      colocar(p[0], p[1], dx, dz); corpo.position.y = CHAO + alt + 0.03 * Math.abs(Math.sin(t * 5.2)); corpo.rotation.z = 0.12 * Math.sin(t * 5.2);
    } };
  },
};
