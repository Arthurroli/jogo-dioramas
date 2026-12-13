// Ilhas flutuantes em voxel (Claude, 06/12/2026) — teste de estilo da Curadoria #42 (demo Tiny World Builder, @aiiii498).
// Só o visual como guia; nada copiado (o projeto de origem é AGPL). Só acréscimo; registrado no fim de objetos.js.
// vx_ceu (cúpula de dia com sol) · vx_ilha (mapa de altura + barriga em cone com ruído; árvores, casa, lago e cachoeira
// montados NO topo calculado, para nada flutuar) · vx_nuvens (tufos macios que derivam) · vx_aviao (biplano voxel por pontos).
// Unidade: 1 voxel = 1 m. Tudo da ilha vira 1 InstancedMesh por material (blocos, vidro, água).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, spline, clamp } from './util.js';

// ---------- ruído 2D (value noise) determinístico ----------
function ruido2(seed) {
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; };
  return (x, y) => 0.6 * n(x, y) + 0.3 * n(x * 2.1 + 5, y * 2.1 + 3) + 0.1 * n(x * 4.3 + 9, y * 4.3 + 1);
}
// textura de "grão" de bloco 16×16 (cinza, tingida pela cor da instância), filtro nearest = pixel nítido de jogo voxel
let GRAO = null;
function grao() {
  if (GRAO) return GRAO;
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'), r = rng(7);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 205 + r() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); }
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  return (GRAO = t);
}
let MACIO = null;
function macio() {
  if (MACIO) return MACIO;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.75)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (MACIO = t);
}

// ---------- acumulador de voxels: grade esparsa → InstancedMesh só dos blocos com face exposta ----------
class Voxels {
  constructor() { this.m = new Map(); }
  k(x, y, z) { return `${x},${y},${z}`; }
  por(x, y, z, cor, tipo = 'b') { this.m.set(this.k(x, y, z), { x, y, z, cor, tipo }); }
  tem(x, y, z) { const v = this.m.get(this.k(x, y, z)); return v && v.tipo === 'b'; }
  tira(x, y, z) { this.m.delete(this.k(x, y, z)); }
  malhas(escala = 1, opc = {}) {
    const grupos = { b: [], v: [], a: [] };
    for (const v of this.m.values()) {
      if (v.tipo === 'b' && this.tem(v.x + 1, v.y, v.z) && this.tem(v.x - 1, v.y, v.z) && this.tem(v.x, v.y + 1, v.z) && this.tem(v.x, v.y - 1, v.z) && this.tem(v.x, v.y, v.z + 1) && this.tem(v.x, v.y, v.z - 1)) continue;
      grupos[v.tipo].push(v);
    }
    const geo = new RoundedBoxGeometry(escala, escala, escala, 1, escala * (opc.chanfro ?? 0.07));
    const mats = {
      b: new THREE.MeshStandardMaterial({ map: grao(), roughness: 0.9 }),
      v: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0.0, emissive: new THREE.Color(opc.janela ?? '#000000'), emissiveIntensity: opc.janela ? 1 : 0 }),
      a: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.82 }),
    };
    const out = [], cor = new THREE.Color(), M = new THREE.Matrix4();
    for (const [t, lista] of Object.entries(grupos)) {
      if (!lista.length) continue;
      const im = new THREE.InstancedMesh(t === 'a' ? new THREE.BoxGeometry(escala, escala * 0.8, escala) : geo, mats[t], lista.length);
      lista.forEach((v, i) => { M.makeTranslation(v.x * escala, (v.y + (t === 'a' ? -0.1 : 0)) * escala, v.z * escala); im.setMatrixAt(i, M); im.setColorAt(i, cor.set(v.cor)); });
      im.castShadow = t !== 'a'; im.receiveShadow = true; out.push(im);
    }
    return out;
  }
}
const escolhe = (r, lista) => lista[(r() * lista.length) | 0];
const PAL = {
  grama: ['#6cbf3c', '#62b336', '#78c847', '#5aa832', '#82cf4f'],
  terra: ['#8a5a34', '#7c4f2d', '#966540', '#70462a'],
  pedra: ['#8f9196', '#7d7f85', '#9c9ea4', '#707278', '#868a8c'],
  folha: ['#3f9a3a', '#4aa840', '#378c34', '#56b347'],
  folha2: ['#2f7d38', '#38883c', '#2a7032'],
  tronco: ['#6b4a2e', '#5e4027'],
  agua: '#3a8fd8',
};

// árvore em voxel: tronco + copa em bolha com falhas; (x, y, z) = base do tronco
function arvore(V, r, x, y, z, h = 4, tipo = 0) {
  for (let i = 0; i < h; i++) V.por(x, y + i, z, escolhe(r, PAL.tronco));
  const R = tipo === 1 ? 1.6 : 2.3, cy = y + h + (tipo === 1 ? 0.5 : 0.2), pal = tipo === 1 ? PAL.folha2 : PAL.folha;
  for (let dx = -3; dx <= 3; dx++) for (let dy = -2; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) {
    const d = Math.hypot(dx, (dy - 0.3) * (tipo === 1 ? 0.8 : 1.15), dz);
    if (d <= R + 0.15 && !(d > R - 0.8 && r() < 0.28)) V.por(x + dx, Math.round(cy + dy), z + dz, escolhe(r, pal));
  }
  if (tipo === 1) for (let i = 1; i <= 2; i++) V.por(x, Math.round(cy + 3 + i - 1), z, escolhe(r, pal)); // ponta do pinheiro
}
// casinha: base l×p, parede de tábuas com esteios, porta, janelas (vidro), telhado em degraus com beiral, chaminé
function casa(V, r, x0, y, z0, l = 6, p = 5, h = 3, giro = 0, cores = {}) {
  const tab = cores.parede ?? ['#d1a670', '#c79b63', '#d8b07c'], esteio = cores.esteio ?? ['#6b4a2e', '#5f4128'], tel = cores.telhado ?? ['#3b6fd1', '#3365c2', '#4579d8'];
  const P = (i, yy, k, c, t = 'b') => { // i ao longo da largura, k ao longo do fundo, girado em passos de 90°
    let a = i, b = k; for (let q = 0; q < ((giro / 90) | 0) % 4; q++) [a, b] = [-b, a]; V.por(x0 + a, yy, z0 + b, c, t); };
  const hl = (l - 1) / 2, hp = (p - 1) / 2;
  for (let i = -hl; i <= hl; i++) for (let k = -hp; k <= hp; k++) P(Math.round(i), y, Math.round(k), escolhe(r, PAL.pedra)); // alicerce
  for (let yy = 1; yy <= h; yy++) for (let i = -hl; i <= hl; i++) for (let k = -hp; k <= hp; k++) {
    const borda = Math.abs(i) === hl || Math.abs(k) === hp; if (!borda) continue;
    const canto = Math.abs(i) === hl && Math.abs(k) === hp;
    const ii = Math.round(i), kk = Math.round(k);
    if (kk === Math.round(hp) && ii === 0 && yy <= 2) { P(ii, yy, kk, '#4a3020'); continue; }                  // porta (frente +k)
    if (!canto && yy === 2 && ((Math.abs(kk) === Math.round(hp) && Math.abs(ii) === 2) || (Math.abs(ii) === Math.round(hl) && kk === 0))) { P(ii, yy, kk, cores.vidro ?? '#ffd27a', 'v'); continue; }
    P(ii, yy, kk, canto ? escolhe(r, esteio) : escolhe(r, tab));
  }
  for (let s = 0; s <= hp + 1; s++) { const yy = y + h + 1 + s; // telhado: duas águas ao longo da largura
    for (let i = -hl - 1; i <= hl + 1; i++) for (const k of s === hp + 1 ? [0] : [-(hp + 1 - s), hp + 1 - s]) P(Math.round(i), yy, Math.round(k), escolhe(r, tel));
    if (s <= hp) for (const i of [-hl, hl]) for (let k = -(hp - s); k <= hp - s; k++) P(Math.round(i), yy, Math.round(k), escolhe(r, tab)); // oitões
  }
  for (let yy = y + h + 1; yy <= y + h + hp + 3; yy++) P(Math.round(hl) - 1, yy, -1, escolhe(r, PAL.pedra)); // chaminé
  return { topo: y + h + hp + 3, chamine: (() => { let a = Math.round(hl) - 1, b = -1; for (let q = 0; q < ((giro / 90) | 0) % 4; q++) [a, b] = [-b, a]; return [x0 + a, y + h + hp + 4, z0 + b]; })() };
}

export const PECAS_VOXEL = {
  // Céu de dia: azul que clareia no horizonte, brilho quente em volta do sol; horizonte = cor da névoa (s.neblina).
  vx_ceu(ctx, s) {
    const u = { uSol: { value: new THREE.Vector3(...(s.sol ?? [0.6, 0.25, -0.75])).normalize() }, uHor: { value: new THREE.Color(s.horizonte ?? '#d6e8f2') },
      uZen: { value: new THREE.Color(s.zenite ?? '#4f93d8') }, uQuente: { value: new THREE.Color(s.quente ?? '#ffd9a0') }, uBaixo: { value: new THREE.Color(s.baixo ?? s.horizonte ?? '#d6e8f2') } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uSol, uHor, uZen, uQuente, uBaixo; varying vec3 vDir;
        void main(){ vec3 d = normalize(vDir); float el = d.y;
          vec3 c = el > 0.0 ? mix(uHor, uZen, pow(smoothstep(0.0, 0.6, el), 0.8)) : mix(uHor, uBaixo, smoothstep(0.0, -0.3, el));
          float m = max(dot(d, uSol), 0.0); c = mix(c, uQuente, pow(m, 6.0) * 0.55); c += uQuente * pow(m, 220.0) * 1.2;
          gl_FragColor = vec4(c, 1.0); }` });
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -10;
    return { obj: m, props: {} };
  },

  // Ilha flutuante. s.pos (centro do topo) · s.raio · s.fundo (altura da barriga) · s.relevo (morrinhos do topo) · s.seed
  // s.arvores [[x, z, altura, tipo 0 copa | 1 pinheiro]] (locais) · s.casa {em, largura, fundo, altura, giro, telhado: [cores]}
  // s.lago [x, z, raio] · s.cachoeira (ângulo em graus da borda por onde o lago vaza; rio + cortina que cai) · s.flores (n)
  // s.boia [amplitude m, período s, fase] (flutua) · s.pedras_soltas (n blocos pequenos caindo da barriga)
  vx_ilha(ctx, s) {
    const g = new THREE.Group(), seed = s.seed ?? 1, r = rng(seed), N = ruido2(seed), V = new Voxels();
    const R = s.raio ?? 12, F = s.fundo ?? R * 1.1, rel = s.relevo ?? 1.5, lago = s.lago, alt = new Map();
    const raioEm = (a) => R * (0.82 + 0.22 * N(Math.cos(a) * 1.3 + 7, Math.sin(a) * 1.3 + 3));
    for (let x = -R - 3; x <= R + 3; x++) for (let z = -R - 3; z <= R + 3; z++) {
      const d = Math.hypot(x, z), re = raioEm(Math.atan2(z, x)); if (d > re) continue;
      const q = d / re; let topo = Math.round(rel * (0.5 + 0.5 * N(x * 0.12, z * 0.12)) * (1 - q * q * 0.6));
      let agua = false;
      if (lago && Math.hypot(x - lago[0], z - lago[1]) < lago[2] + 0.6 * N(x * 0.4, z * 0.4)) { topo = Math.min(topo, 0) - 1; agua = true; }
      const barriga = Math.round(2 + F * Math.pow(Math.max(0, 1 - q), 0.75) * (0.7 + 0.45 * (0.5 + 0.5 * N(x * 0.2 + 11, z * 0.2 + 4))));
      alt.set(`${x},${z}`, { topo, agua });
      for (let y = topo; y >= -barriga; y--) {
        const prof = topo - y, mancha = N(x * 0.18 + 40, z * 0.18 + 9), cor = prof === 0 ? (agua ? escolhe(r, PAL.terra) : mancha > 0.25 ? escolhe(r, ['#4f9e2e', '#57a832', '#4a952c']) : mancha < -0.3 ? escolhe(r, ['#8ad254', '#94d85e', '#7fcb4c']) : escolhe(r, PAL.grama)) : prof <= 2 + (r() < 0.4 ? 1 : 0) ? escolhe(r, PAL.terra) : escolhe(r, PAL.pedra);
        V.por(x, y, z, cor);
      }
      if (agua) V.por(x, topo + 1, z, PAL.agua, 'a');
      if (q > 0.25 && r() < (s.pingentes ?? 0.22)) { const n = 1 + (r() * r() * 5 | 0); for (let i = 1; i <= n; i++) V.por(x, -barriga - i, z, escolhe(r, PAL.pedra)); } // pingentes
      if (q > 0.55 && q < 0.95 && r() < 0.35) V.tira(x, -barriga, z);                                                   // borda rasgada
    }
    const topoEm = (x, z) => (alt.get(`${Math.round(x)},${Math.round(z)}`)?.topo ?? 0);
    // cachoeira: canal do lago até a borda no ângulo dado
    let cortina = null;
    if (lago && s.cachoeira != null) {
      const a = THREE.MathUtils.degToRad(s.cachoeira), dx = Math.cos(a), dz = Math.sin(a);
      let bx = lago[0], bz = lago[1], ult = null;
      for (let t = 0; t < R * 2; t += 0.5) { const x = Math.round(lago[0] + dx * t), z = Math.round(lago[1] + dz * t); if (!alt.has(`${x},${z}`)) break; ult = [x, z]; }
      if (ult) {
        for (let t = 0; t < R * 2; t += 0.5) { const x = Math.round(lago[0] + dx * t), z = Math.round(lago[1] + dz * t); const c = alt.get(`${x},${z}`); if (!c) break;
          for (const [ox, oz] of [[0, 0], [Math.round(-dz), Math.round(dx)]]) { const k = alt.get(`${x + ox},${z + oz}`); if (!k || k.agua) continue;
            for (let y = k.topo; y > -1; y--) V.tira(x + ox, y, z + oz); V.por(x + ox, -2, z + oz, escolhe(r, PAL.pedra)); V.por(x + ox, -1, z + oz, PAL.agua, 'a'); k.topo = -2; k.agua = true; } }
        bx = ult[0] + dx * 0.9; bz = ult[1] + dz * 0.9; cortina = { x: bx, z: bz, a };
      }
    }
    const rr = rng(seed + 50);
    for (const [x, z, h = 4, tipo = 0] of s.arvores ?? []) arvore(V, rr, Math.round(x), topoEm(x, z) + 1, Math.round(z), h, tipo);
    let fumaca = null;
    if (s.casa) { const c = s.casa, [cx, cz] = c.em ?? [0, 0];
      const l = c.largura ?? 6, p = c.fundo ?? 5; let base = -99; for (let i = -l; i <= l; i++) for (let k = -p; k <= p; k++) base = Math.max(base, topoEm(cx + i / 2, cz + k / 2));
      for (let i = -(l + 1) / 2; i <= (l + 1) / 2; i++) for (let k = -(p + 1) / 2; k <= (p + 1) / 2; k++) { const x = Math.round(cx + i), z = Math.round(cz + k); // terraplenagem
        const t = topoEm(x, z); for (let y = t + 1; y <= base; y++) V.por(x, y, z, y === base ? escolhe(r, PAL.grama) : escolhe(r, PAL.terra)); for (let y = base + 1; y <= t; y++) V.tira(x, y, z); }
      const res = casa(V, rr, Math.round(cx), base + 1, Math.round(cz), l, p, c.altura ?? 3, c.giro ?? 0, { telhado: c.telhado, parede: c.parede, vidro: c.vidro });
      fumaca = res.chamine;
    }
    for (let i = 0; i < (s.flores ?? 0); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R * 0.8, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d), c = alt.get(`${x},${z}`);
      if (!c || c.agua || V.tem(x, c.topo + 1, z)) continue; V.por(x, c.topo + 1, z, escolhe(r, ['#f4e04a', '#f07aa8', '#ffffff', '#e8584a', '#b08ae8']), 'v'); }
    for (const m of V.malhas(1, { chanfro: s.chanfro ?? 0.07 })) g.add(m);
    // tufinhos de capim e flores (blocos de 0,3 m) sobre a grama livre
    const nt = s.tufos ?? 0;
    if (nt) { const geo = new THREE.BoxGeometry(0.3, 0.3, 0.3), im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), nt), M = new THREE.Matrix4(), c = new THREE.Color(); let k = 0;
      for (let i = 0; i < nt * 3 && k < nt; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R * 0.85, x = Math.cos(a) * d, z = Math.sin(a) * d, cel = alt.get(`${Math.round(x)},${Math.round(z)}`);
        if (!cel || cel.agua || V.m.has(V.k(Math.round(x), cel.topo + 1, Math.round(z)))) continue;
        const flor = r() < 0.3, h = flor ? 0.15 : 0.15 + r() * 0.3;
        M.makeScale(1, flor ? 1 : 1 + r() * 1.5, 1).setPosition(x, cel.topo + 0.5 + h, z); im.setMatrixAt(k, M);
        im.setColorAt(k++, c.set(flor ? escolhe(r, ['#f4e04a', '#f07aa8', '#ffffff', '#e8584a', '#b08ae8']) : escolhe(r, ['#4f9e2e', '#6cbf3c', '#3f8a2a']))); }
      im.count = k; im.castShadow = true; im.receiveShadow = true; g.add(im); }
    // flores ficam pequenas: escala a instância de vidro que é flor? (flores e janelas usam o mesmo material 'v'; janelas brilham pela cor)
    // cortina d'água
    let tickAgua = null;
    if (cortina) {
      const H = s.queda ?? F + 10, L = 2.2, c = document.createElement('canvas'); c.width = 64; c.height = 256; const cg = c.getContext('2d'), r2 = rng(seed + 9);
      cg.fillStyle = 'rgba(170,215,255,0.55)'; cg.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 90; i++) { cg.fillStyle = `rgba(255,255,255,${0.25 + r2() * 0.6})`; cg.fillRect(r2() * 64, r2() * 256, 1 + r2() * 3, 20 + r2() * 70); }
      const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, H / 10); tx.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
        uniforms: { ...THREE.UniformsLib.fog, tMap: { value: tx }, uT: { value: 0 }, uRep: { value: H / 10 } },
        vertexShader: `#include <fog_pars_vertex>
          varying vec2 vUv; void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mvPosition;
          #include <fog_vertex>
          }`,
        fragmentShader: `#include <fog_pars_fragment>
          uniform sampler2D tMap; uniform float uT, uRep; varying vec2 vUv;
          void main(){ vec4 c = texture2D(tMap, vec2(vUv.x, vUv.y*uRep + uT*1.6)); float borda = smoothstep(0.0,0.18,vUv.x)*smoothstep(1.0,0.82,vUv.x);
            float fim = smoothstep(0.0, 0.55, vUv.y); gl_FragColor = vec4(c.rgb, c.a*borda*fim*1.25);
          #include <fog_fragment>
          }` });
      mat.fog = true;
      const geo = new THREE.PlaneGeometry(L, H, 1, 24); const p = geo.attributes.position; // curva: sai para fora e cai
      for (let i = 0; i < p.count; i++) { const yy = p.getY(i), u = (H / 2 - yy) / H; p.setZ(i, 2.4 * Math.sqrt(u)); p.setY(i, yy); }
      geo.translate(0, -H / 2 - 0.6, 0); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.position.set(cortina.x, -0.4, cortina.z); m.rotation.y = -cortina.a + Math.PI / 2; m.renderOrder = 2; g.add(m);
      // névoa da queda: tufos macios ao longo da cortina
      const nev = new THREE.Group(), r3 = rng(seed + 3);
      for (let i = 0; i < 14; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: macio(), color: '#ffffff', transparent: true, opacity: 0.18 + r3() * 0.12, depthWrite: false }));
        const u = 0.25 + r3() * 0.75; sp.position.set((r3() - 0.5) * 2.5, -0.6 - u * H, 2.4 * Math.sqrt(u) + (r3() - 0.5)); sp.scale.setScalar(2.5 + u * 5); sp.userData.f = r3() * 6; nev.add(sp); }
      nev.position.copy(m.position); nev.rotation.copy(m.rotation); g.add(nev);
      tickAgua = (t) => { mat.uniforms.uT.value = t; nev.children.forEach((sp) => { sp.material.rotation = 0.1 * Math.sin(t * 0.5 + sp.userData.f); }); };
    }
    // fumaça da chaminé
    let tickFum = null;
    if (fumaca && s.fumaca !== false) {
      const fg = new THREE.Group(), K = 12; fg.position.set(...fumaca); g.add(fg);
      for (let i = 0; i < K; i++) fg.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: macio(), color: '#f4f2ee', transparent: true, depthWrite: false })));
      tickFum = (t) => fg.children.forEach((sp, i) => { const u = ((t * 0.18 + i / K) % 1); sp.position.set(u * 2.2 + Math.sin(u * 5 + i) * 0.3, u * 6, -u * 0.8); sp.scale.setScalar(0.8 + u * 2.6); sp.material.opacity = 0.42 * Math.sin(u * Math.PI); });
    }
    // pedras soltas pairando sob a barriga
    const soltas = [];
    for (let i = 0; i < (s.pedras_soltas ?? 0); i++) { const a = r() * 6.283, d = r() * R * 0.6, sz = 0.5 + r() * 0.7;
      const m = new THREE.Mesh(new RoundedBoxGeometry(sz, sz, sz, 1, sz * 0.08), new THREE.MeshStandardMaterial({ map: grao(), color: escolhe(r, PAL.pedra), roughness: 0.9 }));
      m.castShadow = true; m.userData = { y: -F * (0.6 + r() * 0.6) - 3, f: r() * 6, v: 0.3 + r() * 0.4 }; m.position.set(Math.cos(a) * d, m.userData.y, Math.sin(a) * d); m.rotation.set(r(), r(), r()); g.add(m); soltas.push(m); }
    const [ba, bp, bf] = s.boia ?? [0.35, 7, 0], y0 = s.pos?.[1] ?? 0;
    const ent = { obj: g, props: {}, tick(t) {
      g.position.y = y0 + ba * Math.sin((t / bp) * 6.283 + bf);
      tickAgua?.(t); tickFum?.(t);
      for (const m of soltas) { m.position.y = m.userData.y + 0.4 * Math.sin(t * m.userData.v + m.userData.f); m.rotation.y += 0.002; }
    } };
    return ent;
  },

  // Nuvens macias (tufos de sprites) que derivam. s.lista [[x, y, z, tamanho]] · s.vento [vx, vz] m/s · s.cor · s.sombra_cor (base)
  vx_nuvens(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 5), tufos = [];
    for (const [x, y, z, T = 14] of s.lista ?? []) {
      const tufo = new THREE.Group(); tufo.position.set(x, y, z);
      const n = Math.round(7 + T * 0.4);
      for (let i = 0; i < n; i++) { const a = r() * 6.283, d = r() * T * 0.55, alto = r();
        const cor = new THREE.Color(s.sombra_cor ?? '#c9d6e6').lerp(new THREE.Color(s.cor ?? '#ffffff'), 0.35 + alto * 0.65);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: macio(), color: cor, transparent: true, opacity: 0.55 + r() * 0.35, depthWrite: false, fog: true }));
        sp.position.set(Math.cos(a) * d, (alto - 0.3) * T * 0.28, Math.sin(a) * d * 0.6); sp.scale.setScalar(T * (0.35 + r() * 0.4)); tufo.add(sp); }
      g.add(tufo); tufos.push({ tufo, x, z });
    }
    const [vx, vz] = s.vento ?? [0.4, 0];
    return { obj: g, props: {}, tick(t) { for (const k of tufos) k.tufo.position.set(k.x + vx * t, k.tufo.position.y, k.z + vz * t); } };
  },

  // Biplano em voxel (0,25 m/voxel) que voa pelos s.pontos [[x, y, z]...] entre s.de e s.ate; inclina na curva; hélice gira.
  // s.cores {fuselagem, asa, faixa} · s.escala
  vx_aviao(ctx, s) {
    const V = new Voxels(), r = rng(s.seed ?? 3), c = { fuselagem: '#e8e0cc', asa: '#d8443a', faixa: '#2a4e8c', ...(s.cores ?? {}) };
    for (let z = -6; z <= 7; z++) { const w = z > 4 ? 1 : z < -3 ? 0 : 1; for (let x = -w; x <= w; x++) for (let y = -1; y <= (z < -3 ? 0 : 1); y++) V.por(x, y, z, z === 1 || z === 2 ? c.faixa : c.fuselagem); }
    for (let x = -11; x <= 11; x++) for (let z = 1; z <= 4; z++) { V.por(x, -2, z, Math.abs(x) > 9 ? c.faixa : c.asa); V.por(x, 4, z, Math.abs(x) > 9 ? c.faixa : c.asa); }
    for (const x of [-7, 7]) for (let y = -1; y <= 3; y++) V.por(x, y, 2, '#5a4030');                                  // montantes
    for (let x = -4; x <= 4; x++) for (let z = -7; z <= -5; z++) V.por(x, 0, z, c.asa);                               // estabilizador
    for (let y = 1; y <= 4; y++) for (let z = -7; z <= -5; z++) V.por(0, y, z, c.asa);                                 // leme
    V.por(0, 2, 3, '#7ab8e0', 'v'); V.por(0, 2, 4, '#7ab8e0', 'v');                                                     // para-brisa
    for (const x of [-3, 3]) { V.por(x, -3, 3, '#333333'); V.por(x, -4, 3, '#222222'); }                                // rodas
    const corpo = new THREE.Group(); for (const m of V.malhas(0.25, { chanfro: 0.08 })) corpo.add(m);
    const helice = new THREE.Group(); helice.position.set(0, 0, 8 * 0.25);
    for (const k of [0, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.08), new THREE.MeshStandardMaterial({ color: '#4a3424', roughness: 0.6 })); p.rotation.z = k * Math.PI / 2; p.castShadow = true; helice.add(p); }
    corpo.add(helice);
    const g = new THREE.Group(); g.add(corpo); g.scale.setScalar(s.escala ?? 1);
    const pts = s.pontos ?? [[-40, 10, 0], [40, 10, 0]], de = s.de ?? 0, ate = s.ate ?? 10;
    const em = (t) => spline(pts, clamp((t - de) / (ate - de)));
    const fw = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion();
    return { obj: g, props: {}, tick(t) {
      const a = em(t), b = em(t + 0.05), c0 = em(t - 0.05); g.position.set(...a); g.visible = t >= de - 0.01 && t <= ate + 0.01;
      fw.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (fw.lengthSq() < 1e-8) return; fw.normalize();
      M.lookAt(new THREE.Vector3(), fw.clone().negate(), up); q.setFromRotationMatrix(M);
      const curva = ((b[0] - a[0]) * (a[2] - c0[2]) - (b[2] - a[2]) * (a[0] - c0[0])); qr.setFromAxisAngle(new THREE.Vector3(0, 0, 1), clamp(curva * 40, -0.6, 0.6));
      g.quaternion.copy(q).multiply(qr); helice.rotation.z = t * 55;
    } };
  },
};
