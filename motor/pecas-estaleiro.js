// Estaleiro de Nagasaki, 1938–1940 (Claude secundário, 06/12/2026, BREU-034 tomada T2). Nada no acervo servia
// (catálogo, biblioteca/modelos): tudo procedural, sem modelo de terceiros. Escala da série: 1 m da cena ≈ 20 m reais
// (o Musashi tem 13 m). Tudo é função de t: render quadro a quadro determinístico.
//   encosta_cidade   · morros com casas (Nagasaki em volta do porto) + armazéns na beira d'água
//   estaleiro_portico · carreira inclinada + pórtico de treliça (onde a cortina fica pendurada) + guindaste martelo
//   quilha_obra      · quilha em montagem na carreira: chapa de fundo, cavernas e andaimes (prop visivel)
//   barcos_porto     · barcos de pesca/rebocador com rota no tempo, sobem na onda e viram (virar)
//   navio_passageiros · navio de passageiros simples (casco, conveses brancos, chaminé) · props x/z/visivel
//   onda_lancamento  · onda que sai da carreira quando o casco desce (arco que cresce) · altura(x,z,t) para os barcos
import * as THREE from 'three';
import { rng, clamp, lerp } from './util.js';

const RAD = Math.PI / 180;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function ruido2(x, z, seed = 0) { // value noise 2D em [-1,1]
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) * 2 - 1;
}
const fbm = (x, z, seed) => ruido2(x, z, seed) * 0.6 + ruido2(x * 2.1, z * 2.1, seed + 3) * 0.28 + ruido2(x * 4.3, z * 4.3, seed + 7) * 0.12;

// barras finas entre dois pontos (treliça) numa InstancedMesh só
function barras(lista, esp, mat) {
  const geo = new THREE.BoxGeometry(1, 1, 1), m = new THREE.InstancedMesh(geo, mat, lista.length);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
  lista.forEach(([a, b, e], i) => {
    A.set(...a); B.set(...b); d.subVectors(B, A); const L = d.length(); d.normalize();
    q.setFromUnitVectors(Y, d); const s = e ?? esp;
    M.compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(s, L, s)); m.setMatrixAt(i, M);
  });
  m.castShadow = true; m.receiveShadow = true; return m;
}
// torre de treliça quadrada: 4 montantes, anéis e X em cada face
function torre(lista, x, y0, z, lado, alt, passo, esp) {
  const h = lado / 2, c = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (const [a, b] of c) lista.push([[x + a, y0, z + b], [x + a, y0 + alt, z + b], esp * 1.6]);
  for (let y = y0; y < y0 + alt - 1e-6; y += passo) {
    const y2 = Math.min(y0 + alt, y + passo);
    for (let k = 0; k < 4; k++) {
      const [a1, b1] = c[k], [a2, b2] = c[(k + 1) % 4];
      lista.push([[x + a1, y2, z + b1], [x + a2, y2, z + b2]]);
      lista.push([[x + a1, y, z + b1], [x + a2, y2, z + b2]]);
      lista.push([[x + a2, y, z + b2], [x + a1, y2, z + b1]]);
    }
  }
}
// viga treliçada horizontal entre dois pontos (banzo de cima, de baixo e diagonais)
function viga(lista, a, b, alt, n, esp) {
  for (const dy of [0, -alt]) lista.push([[a[0], a[1] + dy, a[2]], [b[0], b[1] + dy, b[2]], esp * 1.4]);
  for (let i = 0; i < n; i++) {
    const p = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
    const u1 = i / n, u2 = (i + 1) / n, P1 = p(u1), P2 = p(u2);
    lista.push([[P1[0], P1[1] - alt, P1[2]], [P1[0], P1[1], P1[2]]]);
    lista.push([[P1[0], P1[1] - alt, P1[2]], [P2[0], P2[1], P2[2]]]);
  }
}


// telhado de duas águas: prisma triangular ao longo de z (comprimento L), base B, altura h, apoiado em y = 0
function telhado(L, B, h) {
  const sh = new THREE.Shape([new THREE.Vector2(-B / 2 - 0.04, 0), new THREE.Vector2(B / 2 + 0.04, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: L * 1.02, bevelEnabled: false }); geo.translate(0, 0, -L * 0.51); return geo;
}

// ---------- encosta_cidade ----------
// s.x [min,max], s.z [min,max] (terra; a água fica em z > s.costa), s.costa (z da linha d'água, 2), s.altura (16),
// s.casas (n, 900), s.plano [[x0,z0,x1,z1], ...] (pátios planos sem casa: estaleiro), s.cor_morro, s.cor_baixo,
// s.armazens [[x, z, comprimento, largura, altura, giro], ...], s.seed.
function encosta(_ctx, s) {
  const g = new THREE.Group(), seed = s.seed ?? 11, r = rng(seed);
  const [x0, x1] = s.x ?? [-140, 100], [z0, z1] = s.z ?? [-120, 6], costa = s.costa ?? 2, Hm = s.altura ?? 16, base = s.base ?? 0.3;
  const planos = s.plano ?? [];
  const noPlano = (x, z, m = 0) => planos.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);
  const h = (x, z) => {
    if (z > costa) return lerp(base, -0.8, clamp((z - costa) / 3));
    const d = costa - z, sub = Math.pow(clamp((d - 10) / 90), 1.25) * Hm * (0.75 + 0.35 * fbm(x * 0.02, z * 0.02, seed));
    const crista = Math.max(0, fbm(x * 0.035, z * 0.05, seed + 5)) * Hm * 0.35 * clamp((d - 25) / 40);
    let y = base + sub + crista;
    if (noPlano(x, z, 6)) { const k = noPlano(x, z) ? 1 : 0.5; y = lerp(y, base, k); }
    return y;
  };
  const W = x1 - x0, D = z1 - z0, nx = Math.round(W / 1.5), nz = Math.round(D / 1.5);
  const geo = new THREE.PlaneGeometry(W, D, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const P = geo.attributes.position, cores = [], cm = new THREE.Color(s.cor_morro ?? '#3d463a'), cb = new THREE.Color(s.cor_baixo ?? '#5a5850'), ca = new THREE.Color('#4a4a44');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = h(x, z); P.setY(i, y);
    const c = cb.clone().lerp(cm, sstep(1, 5, y)).lerp(ca, z > costa - 0.5 ? 0.7 : 0);
    c.multiplyScalar(0.88 + 0.18 * fbm(x * 0.3, z * 0.3, seed + 9)); cores.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3)); geo.computeVertexNormals();
  const chao = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); chao.receiveShadow = true; g.add(chao);

  // casas: corpo + telhado de 4 águas (pirâmide), mais densas embaixo do morro
  const n = s.casas ?? 900, corpos = [], tetos = [];
  let tent = 0;
  while (corpos.length < n && tent++ < n * 20) {
    const x = lerp(x0 + 4, x1 - 4, r()), z = lerp(z0 + 6, costa - 5, Math.pow(r(), 0.7));
    if (noPlano(x, z, 2)) continue;
    const y = h(x, z), d = costa - z; if (y > Hm * 0.8 || (d > 60 && r() < 0.5)) continue;
    const sx = 0.22 + r() * 0.25, sz = 0.2 + r() * 0.18, sy = 0.16 + r() * 0.12, gi = (Math.round(r() * 3) * 90 + (r() - 0.5) * 16) * RAD;
    corpos.push({ x, y: y + sy / 2 - 0.04, z, sx, sy, sz, gi, c: r() }); tetos.push({ x, y: y + sy - 0.04 + 0.07, z, s: Math.max(sx, sz) * 0.78, gi });
  }
  const mCorpo = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), corpos.length);
  const gTeto = new THREE.ConeGeometry(0.72, 0.15, 4, 1); gTeto.rotateY(Math.PI / 4);
  const mTeto = new THREE.InstancedMesh(gTeto, new THREE.MeshStandardMaterial({ color: s.cor_telhado ?? '#2e3236', roughness: 0.8 }), tetos.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), cs = [new THREE.Color('#8a857a'), new THREE.Color('#6b6458'), new THREE.Color('#9a968c'), new THREE.Color('#5a554c')];
  corpos.forEach((o, i) => {
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.gi); M.compose(new THREE.Vector3(o.x, o.y, o.z), Q, new THREE.Vector3(o.sx, o.sy, o.sz)); mCorpo.setMatrixAt(i, M);
    mCorpo.setColorAt(i, cs[Math.floor(o.c * cs.length)]);
  });
  tetos.forEach((o, i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.gi); M.compose(new THREE.Vector3(o.x, o.y, o.z), Q, new THREE.Vector3(o.s * 1.9, 1, o.s * 1.9)); mTeto.setMatrixAt(i, M); });
  for (const m of [mCorpo, mTeto]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }

  // armazéns de beira d'água: corpo + telhado de duas águas (prisma)
  const matA = new THREE.MeshStandardMaterial({ color: '#6c6a62', roughness: 0.9 }), matT = new THREE.MeshStandardMaterial({ color: '#3a3e40', roughness: 0.75 });
  for (const [x, z, L, B, H, gi] of s.armazens ?? []) {
    const a = new THREE.Group(), y = h(x, z);
    const c = new THREE.Mesh(new THREE.BoxGeometry(L, H, B), matA); c.position.y = H / 2; a.add(c);
    const tg = telhado(L, B, B * 0.3); tg.rotateY(Math.PI / 2);
    const t = new THREE.Mesh(tg, matT); t.position.y = H; a.add(t);
    a.position.set(x, y - 0.02, z); a.rotation.y = (gi ?? 0) * RAD; a.traverse((o) => { o.castShadow = o.receiveShadow = true; }); g.add(a);
  }
  return { obj: g, props: {}, altura: h };
}

// ---------- estaleiro_portico ----------
// s.carreira: {z0, z1, y0, y1, largura} (topo em z0, entra na água em z1) · s.portico: {x (meia largura), z0, z1, altura, vaos}
// s.guindaste: [x, z, altura, braco] · s.galpoes [[x, z, L, B, H], ...] · s.cor (aço)
function estaleiro(_ctx, s) {
  const g = new THREE.Group();
  const aco = new THREE.MeshStandardMaterial({ color: s.cor ?? '#3c4246', roughness: 0.7, metalness: 0.35 });
  const conc = new THREE.MeshStandardMaterial({ color: '#6e6c66', roughness: 0.95 });
  const C = { z0: -16, z1: 5, y0: 0.95, y1: -0.35, largura: 3.2, ...(s.carreira ?? {}) };
  // carreira: laje inclinada + trilhos de madeira (escorregadores)
  const L = Math.hypot(C.z1 - C.z0, C.y1 - C.y0), ang = Math.atan2(C.y0 - C.y1, C.z1 - C.z0);
  const laje = new THREE.Mesh(new THREE.BoxGeometry(C.largura, 0.5, L), conc);
  laje.position.set(0, (C.y0 + C.y1) / 2 - 0.25, (C.z0 + C.z1) / 2); laje.rotation.x = ang; laje.receiveShadow = true; g.add(laje);
  const mad = new THREE.MeshStandardMaterial({ color: '#4a4036', roughness: 0.9 });
  for (const x of [-0.6, 0.6]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, L), mad); t.position.set(x, (C.y0 + C.y1) / 2 + 0.03, (C.z0 + C.z1) / 2); t.rotation.x = ang; t.receiveShadow = true; g.add(t);
  }
  // muros laterais da carreira (cais)
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, C.z1 - C.z0 - 2), conc); m.position.set(sx * (C.largura / 2 + 0.6), 0.0, (C.z0 + C.z1) / 2 - 1); m.receiveShadow = true; m.castShadow = true; g.add(m);
  }
  const lista = [], esp = s.espessura ?? 0.05;
  const Pt = { x: 5.5, z0: -17, z1: 4, altura: 5.2, vaos: 6, ...(s.portico ?? {}) };
  const zs = []; for (let i = 0; i <= Pt.vaos; i++) zs.push(lerp(Pt.z0, Pt.z1, i / Pt.vaos));
  for (const sx of [-1, 1]) for (const z of zs) torre(lista, sx * Pt.x, 0.2, z, 0.5, Pt.altura, 0.6, esp);
  for (const sx of [-1, 1]) viga(lista, [sx * Pt.x, Pt.altura + 0.2, Pt.z0], [sx * Pt.x, Pt.altura + 0.2, Pt.z1], 0.5, Pt.vaos * 4, esp);
  for (const z of zs) viga(lista, [-Pt.x, Pt.altura + 0.2, z], [Pt.x, Pt.altura + 0.2, z], 0.4, 10, esp);
  // pontes rolantes em cima (duas)
  for (const z of s.pontes ?? [-9, -2]) viga(lista, [-Pt.x, Pt.altura + 0.32, z], [Pt.x, Pt.altura + 0.32, z], 0.3, 8, esp * 1.2);
  // guindaste martelo
  const Gd = s.guindaste ?? [-8.5, 3, 8.5, 11];
  if (Gd) {
    const [gx, gz, ga, gb] = Gd; torre(lista, gx, 0.3, gz, 0.8, ga, 0.8, esp * 1.2);
    viga(lista, [gx, ga + 0.9, gz - gb * 0.3], [gx, ga + 0.9, gz + gb * 0.7], 0.6, 14, esp * 1.1);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.9), aco); cab.position.set(gx, ga + 0.6, gz); cab.castShadow = true; g.add(cab);
    const contra = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.9), conc); contra.position.set(gx, ga + 0.5, gz - gb * 0.28); g.add(contra);
    lista.push([[gx, ga + 0.9, gz + gb * 0.62], [gx, ga * 0.45, gz + gb * 0.62], 0.012]); // cabo do gancho
  }
  g.add(barras(lista, esp, aco));
  // galpões do estaleiro (oficinas) com chaminé
  const matG = new THREE.MeshStandardMaterial({ color: '#615f58', roughness: 0.92 }), matTt = new THREE.MeshStandardMaterial({ color: '#34383a', roughness: 0.8 });
  for (const [x, z, Lg, B, H, ch] of s.galpoes ?? []) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(B, H, Lg), matG); c.position.set(x, 0.3 + H / 2, z); g.add(c);
    const t = new THREE.Mesh(telhado(Lg, B, B * 0.3), matTt); t.position.set(x, 0.3 + H, z); g.add(t);
    if (ch) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, ch, 10), matG); k.position.set(x + B * 0.25, 0.3 + H + ch / 2, z); g.add(k); }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { obj: g, props: {} };
}

// ---------- quilha_obra ----------
// Em coordenadas da carreira: s.comprimento (12), s.boca (2,0), s.inclina (graus; + = popa (z+) mais baixa),
// s.cavernas (quantas cavernas já de pé, a partir da popa), s.andaimes (true). Posicione com pos no meio da quilha.
function quilha(_ctx, s) {
  const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv); piv.rotation.x = (s.inclina ?? 3.1) * RAD;
  const L = s.comprimento ?? 12, B = s.boca ?? 2.0, H = s.pontal ?? 0.85, r = rng(s.seed ?? 3);
  const aco = new THREE.MeshStandardMaterial({ color: s.cor ?? '#4a4f52', roughness: 0.65, metalness: 0.4 });
  const ferr = new THREE.MeshStandardMaterial({ color: '#5a4a3c', roughness: 0.85, metalness: 0.2 });
  const fundo = new THREE.Mesh(new THREE.BoxGeometry(B * 0.55, 0.04, L), aco); fundo.position.y = 0.12; piv.add(fundo);
  const qv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, L), aco); qv.position.y = 0.2; piv.add(qv);
  // picadeiros (blocos de apoio) sob a quilha
  const mad = new THREE.MeshStandardMaterial({ color: '#4a4036', roughness: 0.95 });
  for (let z = -L / 2 + 0.3; z < L / 2; z += 0.8) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), mad); b.position.set(0, 0.05, z); piv.add(b); }
  // cavernas em U (meia elipse por segmentos), da popa para a proa
  const lista = [], nc = s.cavernas ?? 14, passo = L / 30;
  for (let i = 0; i < nc; i++) {
    const z = L / 2 - 0.4 - i * passo, k = 1 - Math.pow(Math.abs(z) / (L / 2), 3) * 0.6, a = B / 2 * k, b = H;
    const seg = 9; let ant = null;
    for (let j = 0; j <= seg; j++) {
      const th = -Math.PI / 2 + (j / seg) * Math.PI; // de um bordo ao outro passando pelo fundo
      const p = [Math.sin(th) * a, 0.14 + b * (1 - Math.cos(th)) * 0.9, z];
      if (ant) lista.push([ant, p]); ant = p;
    }
  }
  // longarinas ligando as cavernas
  if (nc > 1) for (const th of [-1.2, -0.6, 0, 0.6, 1.2]) {
    const z1 = L / 2 - 0.4, z2 = L / 2 - 0.4 - (nc - 1) * passo, a = B / 2 * 0.9;
    lista.push([[Math.sin(th) * a, 0.14 + H * (1 - Math.cos(th)) * 0.9, z1], [Math.sin(th) * a, 0.14 + H * (1 - Math.cos(th)) * 0.9, z2], 0.025]);
  }
  piv.add(barras(lista, 0.03, aco));
  // andaimes de madeira dos dois bordos
  if (s.andaimes !== false) {
    const la = [];
    for (const sx of [-1, 1]) for (let z = L / 2 - 0.3; z > L / 2 - 0.3 - Math.max(2, nc * passo + 1); z -= 0.7) {
      const x = sx * (B / 2 + 0.35); la.push([[x, 0, z], [x, 1.3, z], 0.03]);
      for (const y of [0.45, 0.9, 1.3]) la.push([[x, y, z], [x, y, z - 0.7], 0.025]);
    }
    piv.add(barras(la, 0.03, mad));
  }
  // chapas soltas no chão da carreira
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.4 + r() * 0.4, 0.03, 0.25 + r() * 0.3), ferr); c.position.set((r() - 0.5) * 2.4, 0.03, (r() - 0.5) * L * 0.9); c.rotation.y = r() * 3; piv.add(c); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { obj: g, props: { visivel: (v) => { g.visible = v > 0.5; } } };
}

// ---------- barcos ----------
function cascoBarco(L, B, H) {
  const geo = new THREE.BoxGeometry(L, H, B, 8, 2, 2), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) / (L / 2), y = P.getY(i) / (H / 2);
    let k = 1; if (x > 0.2) k = 1 - Math.pow((x - 0.2) / 0.8, 1.6) * 0.95; if (x < -0.75) k = 0.85;
    if (y < 0) k *= 0.6 + 0.4 * (y + 1);
    P.setZ(i, P.getZ(i) * k); if (x > 0.6 && y > 0) P.setY(i, P.getY(i) + (x - 0.6) * H * 0.4);
  }
  geo.computeVertexNormals(); return geo;
}
function barco(s, mats) {
  const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
  const L = s.comprimento ?? 0.6, B = L * 0.32, H = L * 0.16;
  const c = new THREE.Mesh(cascoBarco(L, B, H), s.reboque ? mats.escuro : mats.madeira); c.position.y = H * 0.25; piv.add(c);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(L * 0.24, H * 1.1, B * 0.6), mats.cabine); cab.position.set(-L * 0.15, H * 1.1, 0); piv.add(cab);
  if (s.reboque) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.12, B * 0.14, H * 1.6, 8), mats.escuro); ch.position.set(-L * 0.05, H * 2.2, 0); piv.add(ch); }
  else { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, L * 0.7, 5), mats.madeira); m.position.set(L * 0.12, L * 0.38, 0); piv.add(m); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, piv, L, H };
}
// s.barcos: [{pos:[x,z], giro, comprimento, rota:[[t,x,z],...], virar:[t0, dur, lado], reboque}], s.onda: id da onda_lancamento
function barcos(ctx, s) {
  const g = new THREE.Group();
  const mats = { madeira: new THREE.MeshStandardMaterial({ color: '#5a4e40', roughness: 0.9 }), cabine: new THREE.MeshStandardMaterial({ color: '#7a756a', roughness: 0.9 }),
    escuro: new THREE.MeshStandardMaterial({ color: '#2c2e30', roughness: 0.7 }) };
  const itens = (s.barcos ?? []).map((b, i) => { const o = barco(b, mats); g.add(o.g); return { ...o, b, fase: i * 1.7 }; });
  const posEm = (b, t) => {
    if (!b.rota) return b.pos;
    const R = b.rota; if (t <= R[0][0]) return [R[0][1], R[0][2]];
    for (let i = 1; i < R.length; i++) if (t <= R[i][0]) { const u = (t - R[i - 1][0]) / (R[i][0] - R[i - 1][0]); return [lerp(R[i - 1][1], R[i][1], u), lerp(R[i - 1][2], R[i][2], u)]; }
    const u = R[R.length - 1]; return [u[1], u[2]];
  };
  return {
    obj: g, props: {},
    tick(t) {
      const onda = s.onda ? ctx.entidades[s.onda] : null;
      for (const it of itens) {
        const [x, z] = posEm(it.b, t), p2 = posEm(it.b, t + 0.1);
        it.g.position.set(x, 0, z);
        it.g.rotation.y = it.b.rota && (Math.abs(p2[0] - x) + Math.abs(p2[1] - z) > 1e-5) ? Math.atan2(-(p2[1] - z), p2[0] - x) : (it.b.giro ?? 0) * RAD;
        const hO = onda ? onda.altura(x, z, t) : 0, dx = onda ? (onda.altura(x + 0.2, z, t) - onda.altura(x - 0.2, z, t)) / 0.4 : 0, dz = onda ? (onda.altura(x, z + 0.2, t) - onda.altura(x, z - 0.2, t)) / 0.4 : 0;
        let rol = Math.sin(t * 1.1 + it.fase) * 0.035 + dz * 0.9, arf = Math.sin(t * 0.8 + it.fase) * 0.02 - dx * 0.9, af = 0;
        if (it.b.virar) { const [t0, d, lado] = it.b.virar, u = sstep(t0, t0 + d, t); rol += (lado ?? 1) * u * 2.6; af = u * it.H * 0.9; }
        it.piv.rotation.set(rol, 0, arf); it.piv.position.y = hO - af + Math.sin(t * 1.3 + it.fase) * 0.006;
      }
    },
  };
}

// ---------- navio_passageiros ----------
// s.comprimento (8), s.cor_casco, s.cor_conves · props x, z, visivel. Proa em +x (gire com rotY).
function passageiros(_ctx, s) {
  const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
  const L = s.comprimento ?? 8, B = L * 0.13, H = L * 0.075;
  const mc = new THREE.MeshStandardMaterial({ color: s.cor_casco ?? '#2a2c2e', roughness: 0.7, metalness: 0.2 });
  const mb = new THREE.MeshStandardMaterial({ color: s.cor_conves ?? '#b8b6ae', roughness: 0.8 });
  const mp = new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.7 });
  const casco = new THREE.Mesh(cascoBarco(L, B, H), mc); casco.position.y = H * 0.2; piv.add(casco);
  const faixa = new THREE.Mesh(cascoBarco(L * 0.98, B * 1.01, H * 0.18), mb); faixa.position.y = H * 0.62; piv.add(faixa);
  const d1 = new THREE.Mesh(new THREE.BoxGeometry(L * 0.55, H * 0.55, B * 0.8), mb); d1.position.set(-L * 0.04, H * 0.95, 0); piv.add(d1);
  const d2 = new THREE.Mesh(new THREE.BoxGeometry(L * 0.36, H * 0.45, B * 0.7), mb); d2.position.set(L * 0.02, H * 1.45, 0); piv.add(d2);
  const br = new THREE.Mesh(new THREE.BoxGeometry(L * 0.1, H * 0.4, B * 0.75), mb); br.position.set(L * 0.17, H * 1.85, 0); piv.add(br);
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.2, B * 0.22, H * 1.4, 14), mb); ch.position.set(-L * 0.04, H * 2.25, 0); ch.scale.z = 0.8; piv.add(ch);
  const tp = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.205, B * 0.205, H * 0.3, 14), mp); tp.position.set(-L * 0.04, H * 2.85, 0); tp.scale.z = 0.8; piv.add(tp);
  for (const x of [L * 0.3, -L * 0.32]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, H * 3.2, 6), mp); m.position.set(x, H * 2, 0); piv.add(m); }
  for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(L * 0.05, H * 0.12, B * 0.1), mb); b.position.set(-L * 0.18 + i * L * 0.08, H * 1.3, sz * B * 0.42); piv.add(b); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { obj: g, props: { x: (v) => { g.position.x = v; }, z: (v) => { g.position.z = v; }, visivel: (v) => { g.visible = v > 0.5; } },
    tick(t) { piv.rotation.x = Math.sin(t * 0.6) * 0.008; piv.position.y = Math.sin(t * 0.8) * 0.01; } };
}

// ---------- onda_lancamento ----------
// s.centro [x,z], s.inicio (s), s.velocidade (m/s), s.altura (m no começo), s.largura (meia largura da crista),
// s.arco [graus de, graus até] (ângulo no plano xz, 0 = +x, 90 = +z), s.cor, s.espuma. altura(x,z,t) para barcos.
function onda(_ctx, s) {
  const [cx, cz] = s.centro ?? [0, 5], t0 = s.inicio ?? 0, v = s.velocidade ?? 4, A0 = s.altura ?? 0.1, w = s.largura ?? 0.8;
  const [a0, a1] = (s.arco ?? [20, 160]).map((x) => x * RAD), alcance = s.alcance ?? 60;
  const ang = (x, z) => Math.atan2(z - cz, x - cx);
  const mascA = (a) => sstep(a0, a0 + 0.35, a) * (1 - sstep(a1 - 0.35, a1, a));
  const amp = (R) => A0 / Math.sqrt(1 + R / 6) * (1 - sstep(alcance * 0.7, alcance, R));
  const altura = (x, z, t) => {
    if (t < t0) return 0; const R = v * (t - t0), r = Math.hypot(x - cx, z - cz), u = (r - R) / w;
    if (Math.abs(u) > 3) return 0; return amp(R) * mascA(ang(x, z)) * (Math.exp(-u * u) - 0.25 * Math.exp(-(u + 1.6) * (u + 1.6)));
  };
  const na = 120, nu = 16, geo = new THREE.PlaneGeometry(1, 1, na, nu), P = geo.attributes.position;
  const cores = new Float32Array(P.count * 3); geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; m.receiveShadow = true;
  const ca = new THREE.Color(s.cor ?? '#6f7c7e'), ce = new THREE.Color(s.espuma ?? '#c8ccc8');
  return {
    obj: m, props: {}, altura,
    tick(t) {
      if (t < t0) { m.visible = false; return; }
      const R = v * (t - t0); m.visible = R < alcance && R > 0.05;
      if (!m.visible) return;
      for (let j = 0; j <= nu; j++) for (let i = 0; i <= na; i++) {
        const k = j * (na + 1) + i, a = lerp(a0, a1, i / na), u = lerp(-3, 2, j / nu), r = Math.max(0.01, R + u * w);
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = altura(x, z, t);
        P.setXYZ(k, x, y - 0.012, z);
        const crista = clamp(y / (amp(R) + 1e-6)), riscos = 0.5 + 0.5 * Math.sin(a * 140 + u * 2.5 + Math.sin(a * 23 + t) * 2);
        const e = Math.pow(crista, 2.2) * (0.35 + 0.65 * riscos) * (u > -0.4 ? 1 : 0.55); // espuma em riscos na crista, rala na face de trás
        const c = ca.clone().lerp(ce, clamp(e)); cores[k * 3] = c.r; cores[k * 3 + 1] = c.g; cores[k * 3 + 2] = c.b;
      }
      P.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}

export const PECAS_ESTALEIRO = {
  encosta_cidade: encosta,
  estaleiro_portico: estaleiro,
  quilha_obra: quilha,
  barcos_porto: barcos,
  navio_passageiros: passageiros,
  onda_lancamento: onda,
};
