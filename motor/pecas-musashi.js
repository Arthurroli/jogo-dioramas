// BREU-034 (Musashi): encouraçado low-poly retrô, mar de batalha, colunas de água e fumaça. Claude, 02/12/2026.
import * as THREE from 'three';
import { rng } from './util.js';
import { modelo as modeloBaixado } from './recursos.js';

const std = (color, roughness = 0.7, metalness = 0.3, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true, ...extra });
function m(g, geo, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}

// Casco: perfil afilado na proa (z+) e popa arredondada, extrudado de cima.
function casco() {
  const s = new THREE.Shape();
  const L = 13, B = 1.95; // ~263 m : 39 m em escala 1:20
  s.moveTo(0, L / 2 + 0.6);
  s.quadraticCurveTo(B * 0.55, L * 0.3, B / 2, L * 0.1);
  s.lineTo(B / 2, -L * 0.32);
  s.quadraticCurveTo(B * 0.45, -L / 2, 0, -L / 2);
  s.quadraticCurveTo(-B * 0.45, -L / 2, -B / 2, -L * 0.32);
  s.lineTo(-B / 2, L * 0.1);
  s.quadraticCurveTo(-B * 0.55, L * 0.3, 0, L / 2 + 0.6);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.12, bevelSegments: 1 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, -0.75, 0);
  return geo;
}

function torre(g, mat, z, rot = 0, alt = 0.5) {
  const t = new THREE.Group(); t.position.set(0, alt, z); t.rotation.y = rot; g.add(t);
  m(t, new THREE.CylinderGeometry(0.5, 0.55, 0.22, 10), mat, 0, 0.05, 0);
  m(t, new THREE.BoxGeometry(0.95, 0.34, 1.05), mat, 0, 0.3, 0.05);
  for (const x of [-0.27, 0, 0.27]) {
    const c = m(t, new THREE.CylinderGeometry(0.045, 0.06, 1.7, 6), mat, x, 0.32, 1.35);
    c.rotation.x = Math.PI / 2 - 0.08;
  }
  return t;
}

function navio(_ctx, s) {
  const g = new THREE.Group();
  const cinza = std(s.cor ?? '#4a4f4c', 0.75, 0.4);
  const escuro = std('#2a2d2b', 0.8, 0.3);
  const deck = std('#5a4c38', 0.9, 0.05);
  m(g, casco(), cinza);
  // linha d'água vermelha-escura
  const lw = m(g, new THREE.BoxGeometry(1.98, 0.12, 9.2), std('#4a1e18', 0.9, 0.1), 0, -0.55, -0.6);
  lw.scale.set(1, 1, 1);
  // convés de madeira
  m(g, new THREE.BoxGeometry(1.75, 0.04, 10.6), deck, 0, 0.5, -0.2);
  // torres: 2 a vante, 1 a ré
  torre(g, cinza, 3.1, 0, 0.5);
  torre(g, cinza, 1.75, 0, 0.85);
  torre(g, cinza, -4.3, Math.PI, 0.5);
  // superestrutura em pagode
  const p = new THREE.Group(); p.position.set(0, 0.5, 0.0); g.add(p);
  m(p, new THREE.BoxGeometry(1.2, 0.7, 2.2), cinza, 0, 0.35, 0);
  m(p, new THREE.BoxGeometry(0.85, 0.8, 1.2), cinza, 0, 1.1, 0.35);
  m(p, new THREE.BoxGeometry(0.6, 0.9, 0.7), cinza, 0, 1.95, 0.45);
  m(p, new THREE.BoxGeometry(0.75, 0.18, 0.5), escuro, 0, 2.5, 0.5); // ponte
  m(p, new THREE.BoxGeometry(0.35, 0.7, 0.35), cinza, 0, 2.95, 0.45);
  m(p, new THREE.BoxGeometry(1.1, 0.06, 0.12), escuro, 0, 3.25, 0.45); // telêmetro
  // chaminé inclinada
  const ch = m(p, new THREE.CylinderGeometry(0.32, 0.42, 1.6, 8), cinza, 0, 1.2, -1.0); ch.rotation.x = -0.28;
  m(p, new THREE.CylinderGeometry(0.33, 0.33, 0.08, 8), escuro, 0, 2.0, -1.25).rotation.x = -0.28;
  // mastro de ré
  m(p, new THREE.CylinderGeometry(0.05, 0.07, 2.2, 5), escuro, 0, 1.4, -2.3);
  // baterias secundárias e antiaéreas
  const r = rng(s.seed ?? 34);
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -2.4 + i * 0.55 + r() * 0.05;
      m(g, new THREE.BoxGeometry(0.22, 0.14, 0.22), escuro, lado * 0.72, 0.6, z);
      const c = m(g, new THREE.CylinderGeometry(0.015, 0.015, 0.35, 4), escuro, lado * 0.82, 0.68, z + 0.12);
      c.rotation.x = Math.PI / 2 - 0.6;
    }
  }
  // janelinhas acesas na superestrutura (bloom)
  const luz = new THREE.MeshBasicMaterial({ color: '#ffb35a' });
  for (let i = 0; i < 6; i++) m(p, new THREE.BoxGeometry(0.06, 0.04, 0.01), luz, -0.25 + i * 0.1, 2.52, 0.76);

  const base = { y: s.pos?.[1] ?? 0 };
  let adernar = s.adernar ?? 0, afundar = s.afundar ?? 0;
  return {
    obj: g, props: {
      adernar: (v) => { adernar = v; },
      afundar: (v) => { afundar = v; },
      proa: (v) => { g.rotation.x = THREE.MathUtils.degToRad(v); },
    },
    tick(t) {
      g.rotation.z = THREE.MathUtils.degToRad(adernar) + Math.sin(t * 0.7) * 0.012;
      g.rotation.x = Math.sin(t * 0.5 + 1) * 0.006;
      g.position.y = base.y - afundar + Math.sin(t * 0.9) * 0.03;
    },
  };
}

// Mar escuro com ondas por vértice (shading facetado retrô).
function mar(_ctx, s) {
  const tam = s.tamanho ?? 160, seg = s.segmentos ?? 120;
  const geo = new THREE.PlaneGeometry(tam, tam, seg, seg); geo.rotateX(-Math.PI / 2);
  const mat = std(s.cor ?? '#16201f', 0.35, 0.6);
  const o = new THREE.Mesh(geo, mat); o.receiveShadow = true;
  const pos = geo.attributes.position, base = pos.array.slice();
  const amp = s.amplitude ?? 0.22;
  return {
    obj: o, props: {},
    tick(t) {
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        pos.array[i * 3 + 1] = amp * (Math.sin(x * 0.35 + t * 1.1) * 0.6 + Math.sin(z * 0.27 - t * 0.8) * 0.5 + Math.sin((x + z) * 0.9 + t * 1.7) * 0.15);
      }
      pos.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}

// Coluna de água de explosão: sobe em `inicio`, cai em ~2,5 s. Esferas facetadas brancas.
function coluna(_ctx, s) {
  const g = new THREE.Group();
  const mat = std('#cfd8d2', 0.9, 0, { transparent: true, opacity: 0.9, emissive: '#3a4440' });
  const r = rng(s.seed ?? 7), bolhas = [];
  for (let i = 0; i < 22; i++) {
    const b = m(g, new THREE.IcosahedronGeometry(0.25 + r() * 0.35, 0), mat, (r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7);
    b.userData = { h: 1.5 + r() * (s.altura ?? 6), d: r() * 0.25 }; b.castShadow = false; bolhas.push(b);
  }
  const ini = s.inicio ?? 1, dur = s.duracao ?? 2.8; g.visible = false;
  return {
    obj: g, props: {},
    tick(t) {
      const k = (t - ini) / dur; g.visible = k > 0 && k < 1;
      if (!g.visible) return;
      for (const b of bolhas) {
        const kk = Math.min(1, Math.max(0, k - b.userData.d));
        const subida = Math.sin(Math.min(1, kk * 1.6) * Math.PI * 0.5) * (1 - Math.max(0, kk - 0.55) * 1.6);
        b.position.y = b.userData.h * Math.max(0, subida);
        b.scale.setScalar(0.4 + kk * 1.4);
      }
      mat.opacity = 0.9 * (1 - Math.max(0, k - 0.6) / 0.4);
    },
  };
}

// Fumaça: billboards escuros que sobem e espalham com o vento.
function fumaca(_ctx, s) {
  const g = new THREE.Group();
  const r = rng(s.seed ?? 3), n = s.n ?? 40, itens = [];
  const cv = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const c = cv.getContext('2d'); const grd = c.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = grd; c.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  for (let i = 0; i < n; i++) {
    const mat = new THREE.SpriteMaterial({ map: tex, color: s.cor ?? '#1a1a18', transparent: true, opacity: 0.6, depthWrite: false });
    const sp = new THREE.Sprite(mat); g.add(sp); itens.push({ sp, f: r(), x: (r() - 0.5) * 0.6 });
  }
  const alt = s.altura ?? 9, vento = s.vento ?? [-0.5, 0.2];
  return {
    obj: g, props: {},
    tick(t) {
      for (const it of itens) {
        const k = (it.f + t * (s.velocidade ?? 0.07)) % 1;
        it.sp.position.set(it.x + vento[0] * k * alt, k * alt, vento[1] * k * alt);
        it.sp.scale.setScalar(0.6 + k * (s.espalha ?? 4));
        it.sp.material.opacity = (s.opacidade ?? 0.55) * Math.sin(k * Math.PI);
      }
    },
  };
}

// Céu de fim de tarde com faixa âmbar baixa (domo com gradiente por vértice).
function ceu(_ctx, s) {
  const geo = new THREE.SphereGeometry(s.raio ?? 90, 32, 16);
  const cores = [], pos = geo.attributes.position;
  const topo = new THREE.Color(s.topo ?? '#0d1414'), meio = new THREE.Color(s.meio ?? '#3a3a2a'), horiz = new THREE.Color(s.horizonte ?? '#c07a3a');
  const solDir = new THREE.Vector3(...(s.sol ?? [-1, 0.05, -0.6])).normalize();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
    const h = Math.max(0, v.y);
    const c = h < 0.12 ? horiz.clone().lerp(meio, h / 0.12) : meio.clone().lerp(topo, Math.min(1, (h - 0.12) / 0.5));
    const sol = Math.max(0, v.dot(solDir)); c.lerp(new THREE.Color('#ffcf80'), Math.pow(sol, 12) * 0.8);
    cores.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  return { obj: o, props: {} };
}

// Navio a partir de modelo BAIXADO (biblioteca/modelos, CC BY — crédito na ficha). Regra 02/12: reaproveitar antes de modelar.
// s.arquivo; s.comprimento (m na cena, maior lado horizontal); s.giro [x,y,z] em graus para acertar o eixo do modelo
// (proa deve ficar para z+); s.cor/rugosidade/metal trocam o material (modelo sem textura); s.manter_material mantém o original.
// props: adernar (graus, rolagem), proa (graus, arfagem), afundar (m), x/z (posição no mar, para um navio andar), visivel.
function navioModelo(_ctx, s) {
  const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
  const { cena } = modeloBaixado(s.arquivo);
  const gi = s.giro ?? [0, 0, 0]; cena.rotation.set(...gi.map((v) => THREE.MathUtils.degToRad(v)));
  const casco = new THREE.MeshStandardMaterial({ color: s.cor ?? '#585d60', roughness: s.rugosidade ?? 0.72, metalness: s.metal ?? 0.35 });
  // s.cortar_acima (m acima da quilha, no referencial do navio): some tudo acima (casco do lançamento, sem superestrutura)
  const uInv = { value: new THREE.Matrix4() };
  if (s.cortar_acima != null) {
    casco.side = THREE.DoubleSide;
    casco.onBeforeCompile = (sh) => {
      sh.uniforms.uInvPiv = uInv; sh.uniforms.uCorte = { value: s.cortar_acima };
      sh.vertexShader = 'uniform mat4 uInvPiv;\nvarying vec3 vPivPos;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vPivPos = (uInvPiv * modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uCorte;\nvarying vec3 vPivPos;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (vPivPos.y > uCorte) discard;');
    };
  }
  cena.traverse((o) => { if (!o.isMesh) return; o.castShadow = s.cortar_acima == null; o.receiveShadow = true; if (!s.manter_material) o.material = casco; });
  piv.add(cena); cena.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(cena), tam = box.getSize(new THREE.Vector3());
  const k = (s.comprimento ?? 13) / Math.max(tam.x, tam.z); cena.scale.multiplyScalar(k); cena.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(cena); const c = box.getCenter(new THREE.Vector3());
  cena.position.x -= c.x; cena.position.z -= c.z; cena.position.y -= box.min.y + (s.calado ?? 0);
  const base = { y: s.pos?.[1] ?? 0 };
  let adernar = s.adernar ?? 0, afundar = s.afundar ?? 0, proa = s.proa ?? 0;
  return {
    obj: g, alvos: { centro: cena },
    props: { adernar: (v) => { adernar = v; }, afundar: (v) => { afundar = v; }, proa: (v) => { proa = v; }, x: (v) => { g.position.x = v; }, z: (v) => { g.position.z = v; }, visivel: (v) => { g.visible = v > 0.5; } },
    tick(t) {
      const bal = s.parado ? 0 : 1; // s.parado: em terra (carreira), sem balanço do mar
      piv.rotation.z = THREE.MathUtils.degToRad(adernar) + Math.sin(t * 0.7) * 0.012 * bal;
      piv.rotation.x = THREE.MathUtils.degToRad(proa) + Math.sin(t * 0.5 + 1) * 0.006 * bal;
      piv.position.y = -afundar + Math.sin(t * 0.9) * 0.03 * bal; g.position.y = base.y;
      if (s.cortar_acima != null) { piv.updateMatrixWorld(true); uInv.value.copy(piv.matrixWorld).invert(); }
    },
  };
}

// Destroço partido a partir do MESMO modelo baixado (Claude, 03/12): corta os triângulos num ponto do comprimento (borda
// rasgada por ruído), proa de pé e enterrada, popa virada de quilha para cima, como no achado de 2015. Cor por vértice:
// aço escuro, ferrugem em manchas e sedimento claro nas faces voltadas para cima. Leito de areia e destroços miúdos opcionais.
// s: arquivo, comprimento, giro, corte (0..1 a partir da popa), rasgo (m), proa {pos,rot,enterrar}, popa {pos,rot,enterrar},
// leito (true/false), leito_cor, n_pedacos, seed.
function destroco(_ctx, s) {
  const g = new THREE.Group();
  const { cena } = modeloBaixado(s.arquivo);
  const gi = s.giro ?? [0, 0, 0]; cena.rotation.set(...gi.map((v) => THREE.MathUtils.degToRad(v)));
  cena.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(cena), tam = box.getSize(new THREE.Vector3());
  // o corte é feito em z: se o comprimento do modelo está em x, gira -90° (proa +x passa a +z; na cena, rotY 90 volta)
  if (tam.x > tam.z) { cena.rotation.y -= Math.PI / 2; cena.updateMatrixWorld(true); box.setFromObject(cena); tam = box.getSize(new THREE.Vector3()); }
  const k = (s.comprimento ?? 13) / Math.max(tam.x, tam.z); cena.scale.multiplyScalar(k); cena.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(cena); const c = box.getCenter(new THREE.Vector3());
  const zCorte = box.min.z + (box.max.z - box.min.z) * (s.corte ?? 0.4), rasgo = s.rasgo ?? 0.5;
  const r = rng(s.seed ?? 34);
  const lados = { proa: [], popa: [] };
  cena.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) {
      const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
      const corte = zCorte + rasgo * (Math.sin(cy * 7.1 + cx * 3.3) * 0.6 + Math.sin(cx * 13.7 - cy * 5.2) * 0.4);
      const alvo = cz > corte ? lados.proa : lados.popa;
      for (let j = 0; j < 9; j += 3) alvo.push(p[i + j] - c.x, p[i + j + 1] - box.min.y, p[i + j + 2] - c.z);
    }
  });
  const aco = new THREE.Color(s.cor ?? '#3d4441'), ferr = new THREE.Color('#5a3f2a'), sed = new THREE.Color(s.sedimento ?? '#7c8078');
  function malha(arr, zPivo) {
    const geo = new THREE.BufferGeometry();
    for (let i = 2; i < arr.length; i += 3) arr[i] -= zPivo;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals();
    const n = geo.attributes.normal.array, cor = new Float32Array(arr.length), tmp = new THREE.Color();
    for (let i = 0; i < arr.length; i += 3) {
      const x = arr[i], y = arr[i + 1], z = arr[i + 2];
      const mancha = 0.5 + 0.5 * Math.sin(x * 4.1 + z * 1.7) * Math.sin(z * 2.9 - y * 3.3);
      tmp.copy(aco).lerp(ferr, Math.pow(mancha, 2) * 0.8);
      if (n[i + 1] > 0.5) tmp.lerp(sed, (n[i + 1] - 0.5) * 1.4); // sedimento por cima
      cor[i] = tmp.r; cor[i + 1] = tmp.g; cor[i + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.25, side: THREE.DoubleSide }));
    m.castShadow = true; m.receiveShadow = true; return m;
  }
  const zc = zCorte - c.z;
  const pecas = {};
  for (const nome of ['proa', 'popa']) {
    const cfg = s[nome] ?? {}, piv = new THREE.Group();
    piv.add(malha(lados[nome], zc)); // pivô na linha do corte
    piv.position.set(...(cfg.pos ?? (nome === 'proa' ? [0, 0, zc + 0.6] : [0.8, 0, zc - 0.8])));
    piv.position.y -= cfg.enterrar ?? 0.4;
    const rot = cfg.rot ?? (nome === 'proa' ? [-4, 8, 3] : [6, -18, 172]);
    piv.rotation.set(...rot.map((v) => THREE.MathUtils.degToRad(v)));
    if (nome === 'popa' && Math.abs(rot[2]) > 90) piv.position.y += tam.y * k * 0.55; // virada: a quilha fica para cima
    g.add(piv); pecas[nome] = piv;
  }
  if (s.leito !== false) { // areia funda com ondulação leve
    const geo = new THREE.PlaneGeometry(s.leito_tamanho ?? 60, s.leito_tamanho ?? 60, 90, 90); geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position.array;
    for (let i = 0; i < P.length; i += 3) P[i + 1] = -0.35 + 0.12 * Math.sin(P[i] * 0.8) * Math.sin(P[i + 2] * 0.6) + 0.05 * Math.sin(P[i] * 3.1 + P[i + 2] * 2.3);
    geo.computeVertexNormals();
    const chao = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: s.leito_cor ?? '#3e423d', roughness: 1, metalness: 0 }));
    chao.receiveShadow = true; g.add(chao);
  }
  const escuro = new THREE.MeshStandardMaterial({ color: '#2c302d', roughness: 0.95, metalness: 0.3, side: THREE.DoubleSide });
  for (let i = 0; i < (s.n_pedacos ?? 46); i++) { // chapas e vigas soltas entre as duas partes
    const t = r(), x = (r() - 0.5) * 6 + t * 1.2, z = zc + (r() - 0.5) * 7;
    const geo = r() < 0.6 ? new THREE.BoxGeometry(0.2 + r() * 0.7, 0.03 + r() * 0.05, 0.15 + r() * 0.5) : new THREE.BoxGeometry(0.06, 0.06, 0.4 + r() * 1.2);
    const o = m(g, geo, escuro, x, -0.3 + r() * 0.08, z); o.rotation.set((r() - 0.5) * 0.8, r() * 6.3, (r() - 0.5) * 0.8);
  }
  return { obj: g, alvos: { proa: pecas.proa, popa: pecas.popa }, props: {} };
}

export const PECAS_MUSASHI = {
  destroco_partido: destroco,
  navio_modelo: navioModelo,
  encouracado_casco: navio,
  mar_batalha: mar,
  coluna_agua: coluna,
  fumaca_navio: fumaca,
  ceu_entardecer: ceu,
};
