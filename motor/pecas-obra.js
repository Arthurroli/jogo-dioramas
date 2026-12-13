// Obra que se monta sozinha (Claude, 04/12/2026). Método tirado da skill MIT lhlGitHub/threejs-architecture-effects
// (docs/repositorios.md §11), reescrito para o studio3d sem React: cada peça sólida (pedra, tijolo, viga, telha)
// guarda início/duração/queda por vértice; UM relógio (progresso 0–1, função de t) move tudo na GPU; cor e sombra
// usam o mesmo deslocamento; peça que ainda não começou é descartada; nada aparece por transparência.
// Só acréscimo; registrado no fim de objetos.js.
//
// obra_casa: casa de tijolo aparente com telha colonial (capa e canal), oitão de tijolo, janelas e porta azuis.
//   s.em [x, z] · s.giro (graus) · s.largura (x, m) · s.fundo (z, m) · s.pe_direito · s.inicio / s.fim (s, montagem)
//   s.luz_em (s, janelas acendem) · s.seed
// obra_lote: chão de terra batida com grama em volta. s.raio · s.seed
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';

function ruido(w, h, pintar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const cor = new THREE.CanvasTexture(c); cor.colorSpace = THREE.SRGBColorSpace; cor.wrapS = cor.wrapT = THREE.RepeatWrapping; cor.anisotropy = 8;
  const rel = new THREE.CanvasTexture(c); rel.wrapS = rel.wrapT = THREE.RepeatWrapping; // relevo: linear, não sRGB
  return { cor, rel };
}
let TX = null;
function texturas() {
  if (TX) return TX;
  const grao = (base, n, a, seed, risco = 0) => ruido(256, 256, (g, W, H) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${a * r()})`;
      if (risco) g.fillRect(r() * W, r() * H, 30 + r() * 120, 1 + r() * 2); else g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  });
  return (TX = { tijolo: grao('#d8d8d8', 5000, 0.35, 3), madeira: grao('#d0d0d0', 400, 0.45, 4, 1), telha: grao('#dcdcdc', 3000, 0.25, 5),
    pedra: grao('#cfcfcf', 7000, 0.45, 6), massa: grao('#e0e0e0', 6000, 0.2, 7), terra: grao('#c8c8c8', 9000, 0.4, 8) });
}

// Construtor: junta peças por material, com o cronograma gravado em cada vértice (aObra = início, duração, queda).
class Obra {
  constructor() { this.lotes = new Map(); this.cache = new Map(); this.t = new THREE.Object3D(); this.progresso = { value: 0 }; this.n = 0; }
  geo(k, f) { if (!this.cache.has(k)) this.cache.set(k, f()); return this.cache.get(k); }
  add(geo, mat, ini, o = {}) {
    this.t.position.set(...(o.p ?? [0, 0, 0])); this.t.rotation.set(...(o.r ?? [0, 0, 0])); this.t.scale.set(...(o.s ?? [1, 1, 1])); this.t.updateMatrix();
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(this.t.matrix);
    const n = g.attributes.position.count, cron = new Float32Array(n * 3), cor = new Float32Array(n * 3), tin = o.tinta ?? [1, 1, 1];
    const uv = g.attributes.uv, off = (Math.sin(this.n * 127.1) * 43758.5453) % 1; // grão diferente em cada peça
    if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (o.uvs ?? 1) + off, uv.getY(i) * (o.uvs ?? 1) + off * 0.731);
    const nr = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      cron.set([ini, o.dur ?? 0.02, o.queda ?? 0.6], i * 3);
      const baixo = nr ? THREE.MathUtils.lerp(0.72, 1, THREE.MathUtils.smoothstep(nr.getY(i), -0.8, 0.2)) : 1; // face de baixo mais escura
      cor.set(tin.map((v) => v * baixo), i * 3);
    }
    g.setAttribute('aObra', new THREE.BufferAttribute(cron, 3)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'aObra', 'color'].includes(k)) g.deleteAttribute(k);
    if (!this.lotes.has(mat)) this.lotes.set(mat, []); this.lotes.get(mat).push(g); this.n++;
  }
  caixa(tam, p, mat, ini, o = {}) { this.add(this.geo('c' + tam.map((v) => v.toFixed(3)), () => new THREE.BoxGeometry(...tam)), mat, ini, { ...o, p }); }
  fechar(pai, mats) {
    const prog = this.progresso;
    const injetar = (m) => {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uObra = prog;
        sh.vertexShader = 'attribute vec3 aObra; uniform float uObra; varying float vObra;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float bt = clamp((uObra - aObra.x) / max(0.0001, aObra.y), 0.0, 1.0); vObra = bt;
          float assenta = sin(bt * 6.2831853) * pow(1.0 - bt, 2.0) * 0.035;
          transformed.y += aObra.z * (pow(1.0 - bt, 3.0) - assenta);`);
        sh.fragmentShader = 'varying float vObra;\n' + sh.fragmentShader.replace('void main() {', 'void main() { if (vObra <= 0.0) discard;');
      };
      m.customProgramCacheKey = () => 'obra-montagem-v1';
    };
    for (const [nome, lista] of this.lotes) {
      const geo = mergeGeometries(lista, false); geo.computeBoundingSphere(); lista.forEach((g) => g.dispose());
      const mat = mats[nome]; injetar(mat);
      const m = new THREE.Mesh(geo, mat); m.name = 'obra-' + nome; m.castShadow = nome !== 'vidro'; m.receiveShadow = true; m.frustumCulled = false;
      const prof = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); injetar(prof); m.customDepthMaterial = prof;
      pai.add(m);
    }
    this.cache.forEach((g) => g.dispose()); this.cache.clear(); this.lotes.clear();
  }
}

// tira os vãos [u0, u1, y0, y1] de um trecho [a, b] na altura [ya, yb] → pedaços que sobram
function recortar(a, b, ya, yb, vaos) {
  let pedacos = [[a, b]];
  for (const [u0, u1, y0, y1] of vaos) {
    if (yb <= y0 || ya >= y1) continue;
    pedacos = pedacos.flatMap(([p, q]) => (q <= u0 || p >= u1 ? [[p, q]] : [[p, Math.min(q, u0)], [Math.max(p, u1), q]].filter(([x, y]) => y - x > 0.04)));
  }
  return pedacos;
}

export const PECAS_OBRA = {
  obra_lote(ctx, s) {
    const T = texturas(), R = s.raio ?? 12, g = new THREE.Group(), r = rng(s.seed ?? 21);
    const gt = T.terra.cor.clone(); gt.repeat.set(60, 60); gt.needsUpdate = true;
    const grama = new THREE.Mesh(new THREE.CircleGeometry(260, 64), new THREE.MeshStandardMaterial({ map: gt, color: '#56603a', roughness: 1 }));
    grama.rotation.x = -Math.PI / 2; grama.receiveShadow = true; g.add(grama);
    // terreiro: mancha de terra com borda irregular e esfumada (canvas com alfa), sem disco duro
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const k = c.getContext('2d'), E = N / (2 * R * 1.5);
    k.fillStyle = '#7f6046'; k.filter = `blur(${Math.round(E * 0.9)}px)`; k.beginPath();
    for (let a = 0; a <= 64; a++) { const t = a / 64 * 6.283, d = R * (0.82 + 0.12 * Math.sin(t * 3 + 1) + 0.06 * Math.sin(t * 7)) * E;
      (a ? k.lineTo : k.moveTo).call(k, N / 2 + Math.cos(t) * d, N / 2 + Math.sin(t) * d * 0.85); }
    k.fill(); k.filter = 'none';
    for (let i = 0; i < 4000; i++) { const v = r() < 0.5 ? 40 : 200; k.fillStyle = `rgba(${v},${v * 0.8},${v * 0.6},${0.08 * r()})`; k.fillRect(r() * N, r() * N, 2 + r() * 4, 2 + r() * 4); }
    const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace;
    const terra = new THREE.Mesh(new THREE.PlaneGeometry(R * 3, R * 3), new THREE.MeshStandardMaterial({ map: tt, transparent: true, depthWrite: false, roughness: 1 }));
    terra.rotation.x = -Math.PI / 2; terra.position.y = 0.01; terra.receiveShadow = true; g.add(terra);
    // capim em tufos, mais denso longe do terreiro
    const tufo = new THREE.ConeGeometry(0.05, 0.3, 4), inst = new THREE.InstancedMesh(tufo, new THREE.MeshStandardMaterial({ color: '#66713f', roughness: 1 }), 2500), o = new THREE.Object3D();
    for (let i = 0; i < 2500; i++) { const a = r() * 6.283, d = R * (1.0 + Math.pow(r(), 0.7) * 2.2); o.position.set(Math.cos(a) * d, 0.12, Math.sin(a) * d); o.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6); o.scale.setScalar(0.5 + r()); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); }
    inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
    // árvores de copa redonda num anel ao fundo (troncos + 3 bolhas), para a casa não ficar no vazio
    const partes = [], cor = (geo, col) => { geo = geo.toNonIndexed(); geo.deleteAttribute('uv'); const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let q = 0; q < n; q++) a.set(col, q * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
    partes.push(cor(new THREE.CylinderGeometry(0.12, 0.18, 2.4, 6).translate(0, 1.2, 0), [0.25, 0.19, 0.14]));
    for (const [x, y, z, rr] of [[0, 3.0, 0, 1.5], [0.8, 2.6, 0.3, 1.1], [-0.7, 2.7, -0.2, 1.15]]) partes.push(cor(new THREE.IcosahedronGeometry(rr, 3).translate(x, y, z), [0.13, 0.18, 0.1]));
    const arvore = mergeGeometries(partes), na = s.arvores ?? 70, ia = new THREE.InstancedMesh(arvore, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), na);
    for (let i = 0; i < na; i++) { const a = r() * 6.283, d = 42 + r() * 60, e = 1.0 + r() * 1.2; o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); o.rotation.set(0, r() * 6, 0); o.scale.set(e, e * (0.8 + r() * 0.5), e); o.updateMatrix(); ia.setMatrixAt(i, o.matrix); }
    ia.castShadow = true; ia.receiveShadow = true; g.add(ia);
    return { obj: g, props: {} };
  },

  obra_casa(ctx, s) {
    const T = texturas(), r = rng(s.seed ?? 41), g = new THREE.Group(), O = new Obra();
    const [cx, cz] = s.em ?? [0, 0]; g.position.set(cx, 0, cz); g.rotation.y = THREE.MathUtils.degToRad(s.giro ?? 0);
    const W = s.largura ?? 6.0, D = s.fundo ?? 4.4, H = s.pe_direito ?? 2.7, e = 0.2; // e = espessura da parede
    const BL = 0.25, BH = 0.085, J = 0.012;      // tijolo: comprimento, altura da fiada, junta
    const BASE = 0.3;                              // alicerce de pedra até 0,3 m
    const ia = (s.inclinacao ?? 30) * Math.PI / 180, ov = 0.55;     // caimento do telhado e beiral
    const meia = D / 2 + e / 2, Hc = H + meia * Math.tan(ia);        // altura da cumeeira (eixo x)
    const fase = (a, b, u) => a + (b - a) * u;

    // ---- 1. alicerce: pedras grandes ao redor + piso (0,00–0,12)
    const pedras = []; const perim = [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [W / 2, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]];
    let acum = 0; const total = 2 * (W + D);
    for (const [x0, z0, x1, z1] of perim) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.55);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, lx = Math.abs(x1 - x0) > 0.1;
        const l = L / n - 0.03, a = BASE + 0.08 + r() * 0.04;
        pedras.push([[lx ? l : e + 0.12, a, lx ? e + 0.12 : l], [x, a / 2 - 0.08, z], fase(0.0, 0.08, (acum + u * L) / total)]);
      }
      acum += L;
    }
    for (const [tam, p, ini] of pedras) O.caixa(tam, p, 'pedra', ini, { dur: 0.025, queda: 0.9, tinta: (() => { const v = 0.42 + r() * 0.16; return [v * 1.02, v, v * 0.95]; })() });
    O.caixa([W - e, 0.12, D - e], [0, BASE - 0.06, 0], 'massa', 0.085, { dur: 0.03, queda: 0.4, tinta: [0.4, 0.38, 0.36] }); // contrapiso

    // ---- 2. paredes de tijolo, fiada por fiada, com vãos de verdade (0,12–0,58) + oitões (0,58–0,66)
    const vaosFrente = [[-0.5, 0.5, BASE, BASE + 2.1], [-2.15, -1.15, BASE + 0.9, BASE + 2.0], [1.15, 2.15, BASE + 0.9, BASE + 2.0]];
    const vaosLado = [[-0.55, 0.55, BASE + 0.9, BASE + 2.0]];
    // paredes: eixo (x ou z), posição fixa, sentido, vãos (em coordenada u ao longo do eixo)
    const paredes = [
      { eixo: 'x', fixo: D / 2, vaos: vaosFrente }, { eixo: 'z', fixo: W / 2, vaos: vaosLado },
      { eixo: 'x', fixo: -D / 2, vaos: [[-0.55, 0.55, BASE + 0.9, BASE + 2.0]] }, { eixo: 'z', fixo: -W / 2, vaos: vaosLado },
    ];
    const nFiadas = Math.ceil((H - BASE) / BH), nOitao = Math.ceil((Hc - H) / BH);
    const corTijolo = () => { const v = 0.82 + r() * 0.22; return [0.72 * v + r() * 0.05, 0.36 * v, 0.24 * v]; };
    for (let f = 0; f < nFiadas + nOitao; f++) {
      const ya = BASE + f * BH, yb = ya + BH - J, yc = (ya + yb) / 2, oitao = f >= nFiadas;
      const ini0 = oitao ? fase(0.58, 0.66, (f - nFiadas) / nOitao) : fase(0.12, 0.58, f / nFiadas), passo = oitao ? 0.08 / nOitao : 0.46 / nFiadas;
      let k = 0, nTot = 0;
      const tijolos = [];
      paredes.forEach((pw, ip) => {
        if (oitao && pw.eixo === 'x') return;                       // oitão só nas paredes laterais (cumeeira em x)
        const longa = (pw.eixo === 'x') === (f % 2 === 0);            // amarração: cantos alternam a cada fiada
        const meio = (pw.eixo === 'x' ? W : D) / 2 + (longa ? e / 2 : -e / 2);
        let lim = meio;
        if (oitao) lim = Math.min(meio, meia * (1 - (yb - H) / (Hc - H)) + e * 0.3); // corta na linha do telhado
        if (lim < 0.08) return;
        const des = (f % 2) * BL / 2;                                 // junta desencontrada
        for (let a = -lim - des; a < lim; a += BL) {
          for (const [p, q] of recortar(Math.max(a, -lim), Math.min(a + BL, lim), ya, yb, oitao ? [] : pw.vaos)) {
            const L = q - p - J, u = (p + q) / 2; if (L < 0.04) continue;
            const pos = pw.eixo === 'x' ? [u, yc, pw.fixo] : [pw.fixo, yc, u];
            const tam = pw.eixo === 'x' ? [L, BH - J, e] : [e, BH - J, L];
            tijolos.push([tam, pos, ip, u]);
          }
        }
      });
      nTot = tijolos.length;
      for (const [tam, pos, ip, u] of tijolos) {                     // a fiada "corre" em volta da casa
        const ord = (k++) / Math.max(1, nTot);
        O.caixa(tam, pos, 'tijolo', ini0 + passo * 0.75 * ord, { dur: passo * 1.4, queda: 0.35, tinta: corTijolo() });
      }
      // massa entre os tijolos: núcleo fino da parede, aparece junto com a fiada (sem transparência)
      paredes.forEach((pw) => {
        if (oitao && pw.eixo === 'x') return;
        let lim = (pw.eixo === 'x' ? W / 2 : D / 2 - e / 2); if (oitao) lim = Math.min(lim, meia * (1 - (yb - H) / (Hc - H)));
        if (lim < 0.08) return;
        for (const [p, q] of recortar(-lim, lim, ya, ya + BH, oitao ? [] : pw.vaos)) {
          const u = (p + q) / 2, L = q - p;
          O.caixa(pw.eixo === 'x' ? [L, BH, e * 0.6] : [e * 0.6, BH, L], pw.eixo === 'x' ? [u, ya + BH / 2, pw.fixo] : [pw.fixo, ya + BH / 2, u], 'massa', ini0, { dur: passo, queda: 0.2, tinta: [0.42, 0.39, 0.35] });
        }
      });
    }
    // vergas de madeira sobre os vãos (entram quando a parede passa da altura delas)
    const verga = (pw, u0, u1, y) => { const L = u1 - u0 + 0.4, u = (u0 + u1) / 2;
      O.caixa(pw.eixo === 'x' ? [L, 0.12, e + 0.02] : [e + 0.02, 0.12, L], pw.eixo === 'x' ? [u, y + 0.06, pw.fixo] : [pw.fixo, y + 0.06, u], 'madeira', fase(0.12, 0.58, (y - BASE + BH) / (H - BASE)) + 0.004, { dur: 0.02, queda: 0.5, tinta: [0.5, 0.34, 0.22] }); };
    paredes.forEach((pw) => pw.vaos.forEach(([u0, u1, , y1]) => verga(pw, u0, u1, y1)));

    // ---- 3. madeiramento: cumeeira, caibros, ripas (0,64–0,76)
    const sobe = Math.tan(ia), ladoZ = meia + ov, yBeiral = H - ov * sobe;
    O.caixa([W + 2 * ov + 0.3, 0.16, 0.12], [0, Hc + 0.02, 0], 'madeira', 0.665, { dur: 0.02, queda: 1.2, tinta: [0.46, 0.31, 0.2] });
    const lenC = Math.hypot(ladoZ, Hc - yBeiral), nCaib = Math.round((W + 2 * ov) / 0.5);
    for (const lado of [1, -1]) {
      const phi = lado > 0 ? ia : Math.PI - ia, n = new THREE.Vector3(0, Math.cos(ia), lado * Math.sin(ia));
      for (let i = 0; i <= nCaib; i++) {
        const x = -W / 2 - ov + i * (W + 2 * ov) / nCaib, mz = lado * ladoZ / 2, my = (Hc + yBeiral) / 2;
        O.caixa([0.07, 0.11, lenC], [x, my + n.y * 0.06, mz + n.z * 0.06], 'madeira', fase(0.67, 0.71, i / nCaib) + (lado < 0 ? 0.004 : 0), { r: [phi, 0, 0], dur: 0.02, queda: 0.8, tinta: [0.52 + r() * 0.08, 0.35, 0.22] });
      }
      const nRip = Math.round(lenC / 0.36);
      for (let j = 0; j < nRip; j++) {
        const d = 0.15 + j * (lenC - 0.25) / (nRip - 1), z = lado * (ladoZ - d * Math.cos(ia)), y = yBeiral + d * Math.sin(ia);
        O.caixa([W + 2 * ov, 0.03, 0.06], [0, y + n.y * 0.13, z + n.z * 0.13], 'madeira', fase(0.71, 0.755, j / nRip), { r: [phi, 0, 0], dur: 0.02, queda: 0.6, tinta: [0.6, 0.42, 0.28] });
      }
    }

    for (const lado of [1, -1]) for (const sx of [-1, 1]) {
      const phi = lado > 0 ? ia : Math.PI - ia, n = new THREE.Vector3(0, Math.cos(ia), lado * Math.sin(ia));
      O.caixa([0.05, 0.42, lenC + 0.1], [sx * (W / 2 + ov + 0.02), (Hc + yBeiral) / 2 + n.y * 0.12, lado * ladoZ / 2 + n.z * 0.12], 'pintura', 0.755, { r: [phi, 0, 0], dur: 0.02, queda: 0.6, tinta: [0.8, 0.78, 0.72] });
    }
    for (const lado of [1, -1]) O.caixa([W + 2 * ov + 0.08, 0.2, 0.04], [0, yBeiral - 0.02, lado * (ladoZ + 0.02)], 'pintura', 0.758, { dur: 0.02, queda: 0.6, tinta: [0.8, 0.78, 0.72] });

    // ---- 4. telhas coloniais: canal (côncava) e capa (convexa), do beiral para a cumeeira (0,76–0,93)
    const TR = 0.115, TL = 0.44, TP = 0.33;     // raio, comprimento, passo ao longo do caimento (sobreposição)
    const canal = new THREE.CylinderGeometry(TR * 0.82, TR, TL, 12, 1, true, Math.PI / 2, Math.PI);
    const capa = new THREE.CylinderGeometry(TR * 0.78, TR * 0.98, TL, 12, 1, true, -Math.PI / 2, Math.PI);
    const corTelha = () => { const v = 0.7 + r() * 0.35, q = r() < 0.12 ? 0.75 : 1; return [0.66 * v * q, 0.3 * v * q + r() * 0.03, 0.2 * v * q]; };
    const nLin = Math.ceil((lenC - 0.1) / TP), nCol = Math.round((W + 2 * ov) / (2 * TR * 1.04));
    for (let j = 0; j < nLin; j++) for (const lado of [1, -1]) {
      const phi = lado > 0 ? ia - Math.PI / 2 : -(Math.PI / 2 + ia), n = new THREE.Vector3(0, Math.cos(ia), lado * Math.sin(ia));
      const d = TL / 2 + j * TP, z = lado * (ladoZ + 0.05 - d * Math.cos(ia)), y = yBeiral - 0.05 * sobe + d * Math.sin(ia);
      for (let i = 0; i < nCol; i++) {
        const x = -W / 2 - ov + (i + 0.5) * (W + 2 * ov) / nCol, ord = (j + i / nCol) / nLin;
        const ini = fase(0.76, 0.92, ord) + (lado < 0 ? 0.006 : 0);
        O.add(canal, 'telha', ini, { p: [x, y + n.y * 0.2, z + n.z * 0.2], r: [phi, 0, 0], dur: 0.012, queda: 0.5, tinta: corTelha() });
        if (i < nCol - 1) O.add(capa, 'telha', ini + 0.004, { p: [x + (W + 2 * ov) / nCol / 2, y + n.y * 0.25, z + n.z * 0.25], r: [phi, 0, 0], dur: 0.012, queda: 0.5, tinta: corTelha() });
      }
    }
    const cume = new THREE.CylinderGeometry(TR * 1.25, TR * 1.1, TL, 10, 1, true, Math.PI, Math.PI);
    for (let x = -W / 2 - ov + TL / 2, i = 0; x < W / 2 + ov; x += TP, i++)
      O.add(cume, 'telha', fase(0.92, 0.95, (x + W / 2 + ov) / (W + 2 * ov)), { p: [x, Hc + 0.27, 0], r: [0, 0, -Math.PI / 2], dur: 0.012, queda: 0.4, tinta: corTelha().map((v) => v * 0.9) });

    // ---- 5. esquadrias azuis, porta, vidros e lampião (0,94–1,00)
    const azul = [0.25, 0.42, 0.6];
    const esquadria = (pw, u0, u1, y0, y1, porta, ini) => {
      const u = (u0 + u1) / 2, L = u1 - u0, A = y1 - y0, x = pw.eixo === 'x', fora = Math.sign(pw.fixo) * (e / 2 - 0.03);
      const P = (du, y, dz = 0) => (x ? [u + du, y, pw.fixo + fora + dz] : [pw.fixo + fora + dz, y, u + du]);
      const T3 = (a, b, c) => (x ? [a, b, c] : [c, b, a]);
      for (const du of [-L / 2 + 0.04, L / 2 - 0.04]) O.caixa(T3(0.08, A, 0.1), P(du, y0 + A / 2), 'pintura', ini, { dur: 0.015, queda: 0.4, tinta: azul });
      O.caixa(T3(L, 0.08, 0.1), P(0, y1 - 0.04), 'pintura', ini, { dur: 0.015, queda: 0.4, tinta: azul });
      if (porta) { for (const du of [-L / 4, L / 4]) O.caixa(T3(L / 2 - 0.1, A - 0.12, 0.05), P(du, y0 + (A - 0.12) / 2, -Math.sign(pw.fixo) * 0.04), 'madeira', ini + 0.01, { dur: 0.015, queda: 0.3, tinta: [0.42, 0.28, 0.18] }); return; }
      O.caixa(T3(L, 0.08, 0.16), P(0, y0 + 0.04, Math.sign(pw.fixo) * 0.04), 'pintura', ini, { dur: 0.015, queda: 0.4, tinta: [0.85, 0.83, 0.78] }); // peitoril
      O.caixa(T3(L - 0.12, A - 0.12, 0.02), P(0, y0 + A / 2, -Math.sign(pw.fixo) * 0.06), 'vidro', ini + 0.008, { dur: 0.015, queda: 0.2 });
      O.caixa(T3(0.04, A - 0.12, 0.04), P(0, y0 + A / 2, -Math.sign(pw.fixo) * 0.03), 'pintura', ini + 0.01, { dur: 0.015, queda: 0.2, tinta: azul });
      O.caixa(T3(L - 0.12, 0.04, 0.04), P(0, y0 + A * 0.55, -Math.sign(pw.fixo) * 0.03), 'pintura', ini + 0.01, { dur: 0.015, queda: 0.2, tinta: azul });
    };
    let q = 0;
    paredes.forEach((pw) => pw.vaos.forEach(([u0, u1, y0, y1]) => esquadria(pw, u0, u1, y0, y1, y0 <= BASE + 0.01, fase(0.94, 0.975, (q++) / 6))));
    // lampião ao lado da porta
    O.caixa([0.05, 0.05, 0.28], [0.85, BASE + 2.05, D / 2 + e / 2 + 0.14], 'ferro', 0.98, { dur: 0.012, queda: 0.3 });
    O.caixa([0.14, 0.2, 0.14], [0.85, BASE + 1.92, D / 2 + e / 2 + 0.26], 'vidro', 0.985, { dur: 0.012, queda: 0.3 });

    // ---- materiais (cor + aspereza + micro-relevo separados por material)
    const M = (tx, rep, rough, extra = {}) => { const c = tx.cor.clone(), b = tx.rel.clone(); c.repeat.set(rep, rep); b.repeat.set(rep, rep); c.needsUpdate = b.needsUpdate = true;
      return new THREE.MeshStandardMaterial({ map: c, bumpMap: b, bumpScale: 1.2, roughness: rough, vertexColors: true, ...extra }); };
    const vidro = new THREE.MeshStandardMaterial({ color: '#1c2a36', roughness: 0.15, metalness: 0.2, emissive: '#ffb062', emissiveIntensity: 0, vertexColors: false });
    const mats = { pedra: M(T.pedra, 0.6, 0.95), massa: M(T.massa, 0.8, 1), tijolo: M(T.tijolo, 0.35, 0.88), madeira: M(T.madeira, 0.5, 0.8),
      telha: M(T.telha, 0.4, 0.75), pintura: M(T.massa, 0.6, 0.6), ferro: new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.5, metalness: 0.7 }), vidro };
    O.fechar(g, mats);

    // luz da varanda + janelas acesas no fim
    const lamp = new THREE.PointLight('#ffb36b', 0, 7, 2); lamp.position.set(0.85, BASE + 1.85, D / 2 + 0.55); g.add(lamp);
    const ini = s.inicio ?? 0.5, fim = s.fim ?? 10, acende = s.luz_em ?? fim + 0.4;
    return { obj: g, props: {}, tick(t) {
      const u = THREE.MathUtils.clamp((t - ini) / (fim - ini), 0, 1);
      O.progresso.value = u * u * (3 - 2 * u) * 0.15 + u * 0.85;     // começo e fim um pouco mais suaves
      const l = THREE.MathUtils.smoothstep(t, acende, acende + 0.8);
      vidro.emissiveIntensity = 1.3 * l; lamp.intensity = 3 * l;
    } };
  },
};
