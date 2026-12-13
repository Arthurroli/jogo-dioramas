import * as THREE from 'three';
import { rng } from './util.js';

const pedra = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
const juntas = new THREE.MeshStandardMaterial({ color: 0x171930, roughness: 0.95 });
const ferro = new THREE.MeshStandardMaterial({ color: 0x223249, roughness: 0.55 });
const vidro = new THREE.MeshStandardMaterial({ color: 0x24a7bb, emissive: 0x18bcce, emissiveIntensity: 0.77 });
const chama = new THREE.MeshBasicMaterial({ color: 0xf0ff9e });
const caixa = new THREE.BoxGeometry(1, 1, 1);
const seixo = new THREE.DodecahedronGeometry(0.67);
function texturaPedra() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const r = rng(541);
  ctx.fillStyle = '#b5b5b5';
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 3900; i++) {
    const x = r() * 256;
    const y = r() * 128;
    const tom = Math.floor(98 + r() * 150);
    ctx.fillStyle = 'rgba(' + tom + ',' + tom + ',' + tom + ',0.23)';
    ctx.fillRect(x, y, 1 + r() * 19, 1 + r() * 4);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
}
const superficie = texturaPedra();
pedra.map = superficie;
pedra.bumpMap = superficie;
pedra.bumpScale = 0.065;


function malha(grupo, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  grupo.add(mesh);
  return mesh;
}

function bloco(grupo, material, x, y, z, w, h, d) {
  const mesh = malha(grupo, caixa, material, x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}

function haste(grupo, material, a, b, raio) {
  const inicio = new THREE.Vector3(...a);
  const direcao = new THREE.Vector3(...b).sub(inicio);
  const meio = inicio.addScaledVector(direcao, 0.5);
  const mesh = malha(grupo, new THREE.CylinderGeometry(raio, raio * 1.15, direcao.length(), 6), material, ...meio);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direcao.normalize());
}

function assentamento(grupo, geometry, pedras, seed) {
  const aleatorio = rng(seed);
  const mesh = new THREE.InstancedMesh(geometry, pedra, pedras.length);
  const bloco = new THREE.Object3D();
  const cor = new THREE.Color();
  pedras.forEach(({ pos, escala, giro = 0, corBase = 0x555979 }, i) => {
    bloco.position.set(...pos);
    bloco.rotation.set((aleatorio() - 0.5) * 0.09, giro, (aleatorio() - 0.5) * 0.08);
    bloco.scale.set(...escala);
    bloco.updateMatrix();
    mesh.setMatrixAt(i, bloco.matrix);
    mesh.setColorAt(i, cor.setHex(corBase).multiplyScalar(0.62 + aleatorio() * 0.68));
  });
  mesh.receiveShadow = true;
  grupo.add(mesh);
}

function arco(grupo, x, y, z, largura, altura, iluminado) {
  const raio = largura / 2;
  const ombro = altura - raio;
  const forma = new THREE.Shape();
  forma.moveTo(-raio, 0);
  forma.lineTo(raio, 0);
  forma.lineTo(raio, ombro);
  forma.absarc(0, ombro, raio, 0, Math.PI, false);
  forma.closePath();
  malha(grupo, new THREE.ShapeGeometry(forma), iluminado ? vidro : juntas, x, y, z);
  const borda = [];
  for (let i = 0; i < 11; i++) {
    const t = Math.PI * (i + 0.5) / 11;
    borda.push({ pos: [x + Math.cos(t) * (raio + 0.10), y + ombro + Math.sin(t) * (raio + 0.10), z + 0.065],
      escala: [0.23, Math.PI * (raio + 0.1) / 11 * 0.94, 0.31], giro: 0, corBase: 0x68828a, angulo: t });
  }
  const aduela = new THREE.MeshStandardMaterial({ color: 0x5a6779, roughness: 0.86 });
  for (const p of borda) bloco(grupo, aduela, ...p.pos, ...p.escala).rotation.z = p.angulo;
  for (let h = 0.15; h < ombro; h += 0.29) {
    for (const lado of [-1, 1]) bloco(grupo, aduela, x + lado * (raio + 0.10), y + h, z + 0.04, 0.23, 0.27, 0.31);
  }
  if (iluminado) {
    bloco(grupo, ferro, x, y + altura * 0.42, z + 0.028, 0.035, altura * 0.83, 0.04);
    for (const fra of [0.31, 0.6]) bloco(grupo, ferro, x, y + altura * fra, z + 0.029, largura, 0.032, 0.04);
  }
}

function torre(grupo, x, z, raio, altura, telhado, seed, janela) {
  const t = new THREE.Group();
  t.position.set(x, 0, z);
  grupo.add(t);
  malha(t, new THREE.CylinderGeometry(raio - 0.07, raio - 0.07, altura, 40), juntas, 0, altura / 2, 0);
  const fiadas = [];
  const voltas = Math.ceil(altura / 0.29);
  const porVolta = Math.ceil(2 * Math.PI * raio / 0.58);
  for (let linha = 0; linha < voltas; linha++) {
    const y = (linha + 0.5) * altura / voltas;
    const r = raio + Math.max(0, (y / altura - 0.82) / 0.18) * raio * 0.26;
    for (let i = 0; i < porVolta; i++) {
      const a = 2 * Math.PI * (i + (linha % 2) * 0.5) / porVolta;
      fiadas.push({ pos: [r * Math.sin(a), y, r * Math.cos(a)], escala: [2 * Math.PI * r / porVolta - 0.025, altura / voltas - 0.022, 0.175], giro: a });
    }
  }
  assentamento(t, caixa, fiadas, seed);
  for (const [y, r] of [[0.20, raio * 1.10], [altura * 0.86, raio * 1.13], [altura, raio * 1.32]]) {
    malha(t, new THREE.CylinderGeometry(r, r * 0.96, 0.23, 40), juntas, 0, y, 0);
  }
  const perfil = f => 0.04 + raio * 1.24 * Math.pow(1 - f, 1.58);
  const pontos = Array.from({ length: 25 }, (_, i) => new THREE.Vector2(perfil(i / 24), i * telhado / 24));
  malha(t, new THREE.LatheGeometry(pontos, 48), juntas, 0, altura + 0.08, 0);
  const ardósia = [];
  const linhas = Math.ceil(telhado / 0.16);
  for (let linha = 0; linha < linhas; linha++) {
    const f = (linha + 0.5) / linhas;
    const r = perfil(f);
    const total = Math.max(5, Math.ceil(2 * Math.PI * r / 0.27));
    for (let i = 0; i < total; i++) {
      const a = 2 * Math.PI * (i + (linha % 2) * 0.5) / total;
      ardósia.push({ pos: [r * Math.sin(a), altura + 0.10 + f * telhado, r * Math.cos(a)],
        escala: [2 * Math.PI * r / total - 0.012, 0.145, 0.052], giro: a, corBase: 0x404e80 });
    }
  }
  assentamento(t, caixa, ardósia, seed + 10);
  const topo = altura + telhado;
  haste(t, ferro, [0, topo, 0], [0, topo + 0.82, 0], 0.026);
  haste(t, ferro, [-0.58, topo + 0.64, 0], [0.58, topo + 0.64, 0], 0.022);
  haste(t, ferro, [0.58, topo + 0.64, 0], [0.36, topo + 0.80, 0], 0.018);
  haste(t, ferro, [0.58, topo + 0.64, 0], [0.36, topo + 0.49, 0], 0.018);
  if (janela) arco(t, 0, altura * 0.50, raio + 0.16, 0.88, 1.72, true);
}

function muro(grupo, a, b, altura, seed, porta = false) {
  const [x, z] = a;
  const comprimento = Math.hypot(b[0] - x, b[1] - z);
  const parede = new THREE.Group();
  parede.position.set((x + b[0]) / 2, 0, (z + b[1]) / 2);
  parede.rotation.y = -Math.atan2(b[1] - z, b[0] - x);
  grupo.add(parede);
  const pedras = [];
  const fiadas = Math.ceil(altura / 0.31);
  const colunas = Math.ceil(comprimento / 0.59);
  const passo = comprimento / colunas;
  for (let j = 0; j < fiadas; j++) {
    const h = (j + 0.5) * altura / fiadas;
    const deslocamento = j % 2 ? passo / 2 : 0;
    for (let u = -comprimento / 2 - deslocamento; u < comprimento / 2; u += passo) {
      const esquerda = Math.max(u, -comprimento / 2);
      const direita = Math.min(u + passo, comprimento / 2);
      const centro = (esquerda + direita) / 2;
      if (porta && Math.abs(centro + 0.49) < 0.68 && h < 2.75) continue;
      pedras.push({ pos: [centro, h, 0], escala: [direita - esquerda - 0.021, altura / fiadas - 0.02, 0.60] });
    }
  }
  assentamento(parede, caixa, pedras, seed);
  if (porta) {
    arco(parede, -0.49, 0.50, 0.33, 1.24, 2.22, false);
    arco(parede, -0.49, 3.18, 0.34, 1.05, 1.57, true);
    for (let i = 0; i < 5; i++) {
      bloco(parede, juntas, -0.49, (i + 1) * 0.066, 1.52 - i * 0.25, 1.95 - i * 0.09, (i + 1) * 0.132, 0.30);
    }
  }
}

function lampiao(grupo, x, y, z, escala, poste) {
  const lanterna = new THREE.Group();
  lanterna.position.set(x, y, z);
  lanterna.scale.setScalar(escala);
  grupo.add(lanterna);
  if (poste) haste(lanterna, ferro, [0, -2.2, 0], [0, 0.08, 0], 0.070);
  malha(lanterna, new THREE.CylinderGeometry(0.30, 0.12, 0.49, 6), chama, 0, 0.25, 0);
  malha(lanterna, new THREE.ConeGeometry(0.36, 0.22, 6), ferro, 0, 0.60, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    haste(lanterna, ferro, [Math.sin(a) * 0.13, 0, Math.cos(a) * 0.13],
      [Math.sin(a) * 0.31, 0.51, Math.cos(a) * 0.31], 0.019);
  }
}

export const PECAS_CASTELO = {
  castelo_fortaleza() {
    const grupo = new THREE.Group();
    muro(grupo, [-3.8, -2.7], [1.7, -2.7], 5.2, 3, true);
    muro(grupo, [1.7, -2.7], [3.4, -8.8], 4.6, 4);
    muro(grupo, [3.4, -8.8], [-3.8, -8.8], 4.6, 5);
    muro(grupo, [-3.8, -8.8], [-3.8, -2.7], 4.6, 6);
    const telha = new THREE.MeshStandardMaterial({ color: 0x282e58, roughness: 0.88 });
    const telhado = malha(grupo, new THREE.CylinderGeometry(0, 1, 2.8, 4), telha, -1.18, 6.1, -5.4);
    telhado.rotation.y = Math.PI / 4;
    telhado.scale.set(3.65, 1, 4.2);
    torre(grupo, 0.74, -1.75, 1.34, 8.15, 3.25, 19, true);
    torre(grupo, -3.05, -3.95, 1.02, 5.30, 2.45, 31, false);
    torre(grupo, 3.03, -7.20, 1.12, 5.65, 2.65, 57, false);
    lampiao(grupo, -0.94, 1.52, -2.15, 0.52, false);
    return { obj: grupo, props: {} };
  },

  castelo_caminho() {
    const grupo = new THREE.Group();
    const trajeto = new THREE.CatmullRomCurve3([
      [2.10, 0, 15], [1.65, 0, 10], [1.53, 0, 6], [0.38, 0, 2.5], [-1.05, 0, 0.65], [-1.53, 0, -1.35],
    ].map(p => new THREE.Vector3(...p)));
    const sorte = rng(63);
    const piso = [];
    const guia = [];
    for (let linha = 0; linha <= 67; linha++) {
      const t = linha / 67;
      const p = trajeto.getPointAt(t);
      const tangente = trajeto.getTangentAt(t);
      const lateral = new THREE.Vector3(-tangente.z, 0, tangente.x);
      const giro = Math.atan2(-lateral.z, lateral.x);
      const meia = 1.53 - 0.28 * t;
      for (let n = -4; n <= 4; n++) {
        const d = (n + (linha % 2 ? 0.23 : -0.23)) * meia / 4.65;
        const c = p.clone().addScaledVector(lateral, d);
        piso.push({ pos: [c.x, 0.035 + sorte() * 0.025, c.z], escala: [0.24 + sorte() * 0.12, 0.10, 0.17 + sorte() * 0.12],
          giro: giro + sorte() * 0.8, corBase: sorte() < 0.22 ? 0x777394 : 0x6c899a });
      }
      if (linha % 2 === 0) {
        for (const lado of [-1, 1]) {
          const c = p.clone().addScaledVector(lateral, lado * meia);
          guia.push({ pos: [c.x, 0.105, c.z], escala: [0.22, 0.21, 0.49], giro, corBase: 0x758ea1 });
        }
      }
    }
    assentamento(grupo, seixo, piso, 51);
    assentamento(grupo, caixa, guia, 52);
    const chao = new THREE.MeshStandardMaterial({ color: 0x24392f, roughness: 1 });
    bloco(grupo, chao, 0, -0.19, 1, 52, 0.32, 52);
    const mureta = [[0.12, -0.38], [1.61, 1.24], [3.18, 3.05], [4.19, 6.0], [4.92, 10.8], [5.36, 14.0]];
    for (let i = 1; i < mureta.length; i++) muro(grupo, mureta[i - 1], mureta[i], 0.91, 80 + i);
    muro(grupo, [-4.05, 4.1], [-2.13, 0.04], 0.69, 89);
    lampiao(grupo, 2.65, 2.86, 1.9, 0.97, true);
    const rochas = [
      [-3.7, 0.37, 7, 2.7, 1.34, 2.3], [6.2, 1.23, 3, 3.45, 3.55, 3.8],
      [4.8, 0.79, -1, 2.10, 2.45, 3.2], [-5.7, 0.4, -2.6, 2.5, 2.5, 3.6],
    ].map(([x, y, z, w, h, d]) => ({ pos: [x, y, z], escala: [w, h, d], giro: sorte() * 6, corBase: 0x45586f }));
    assentamento(grupo, seixo, rochas, 55);
    const grama = [];
    for (const p of guia) {
      const [x, , z] = p.pos;
      for (let i = 0; i < 6; i++) grama.push({ pos: [x + (sorte() - 0.5) * 0.30, 0.07, z + (sorte() - 0.5) * 0.43],
        escala: [0.018, 0.13 + sorte() * 0.22, 0.031], giro: sorte() * 6, corBase: 0x537d52 });
    }
    assentamento(grupo, seixo, grama, 61);
    return { obj: grupo, props: {} };
  },

  castelo_arvore(ctx, s) {
    const grupo = new THREE.Group();
    const sorte = rng(s.seed ?? 91);
    const madeira = new THREE.MeshStandardMaterial({ color: 0x283344, roughness: 0.95 });
    const altura = s.altura ?? 7;
    haste(grupo, madeira, [0, 0, 0], [-0.35, altura * 0.64, 0], 0.17);
    const flores = [];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.399;
      const r = altura * (0.12 + sorte() * 0.23);
      const y = altura * (0.58 + sorte() * 0.4);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      haste(grupo, madeira, [-0.22, y * 0.64, 0], [x, y, z], 0.057);
      for (let n = 0; n < 34; n++) flores.push({ pos: [x + (sorte() - 0.5) * 1.35, y + sorte() * 0.75, z + (sorte() - 0.5) * 1.35],
        escala: [0.15 + sorte() * 0.29, 0.12 + sorte() * 0.19, 0.13 + sorte() * 0.27],
        giro: sorte() * 6, corBase: sorte() < 0.55 ? 0x9a408a : 0x622756 });
    }
    assentamento(grupo, seixo, flores, 23);
    return { obj: grupo, props: {} };
  },

  castelo_ceu() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const g = c.getContext('2d');
    const r = rng(717);
    g.fillStyle = '#050919';
    g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 280; i++) {
      const x = 1510 + r() * 240;
      const y = 295 + (x - 1510) * 0.76 + (r() - 0.5) * 172;
      const raio = 11 + r() * 57;
      const nuvem = g.createRadialGradient(x, y, 0, x, y, raio);
      nuvem.addColorStop(0, i % 5 ? 'rgba(127,21,102,0.16)' : 'rgba(5,5,19,0.46)');
      nuvem.addColorStop(1, 'rgba(22,5,36,0)');
      g.fillStyle = nuvem;
      g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
    }
    for (let i = 0; i < 930; i++) {
      g.fillStyle = 'rgba(181,214,255,' + (0.13 + r() * 0.61) + ')';
      const tamanho = r() < 0.06 ? 2 : 1;
      g.fillRect(r() * c.width, r() * c.height * 0.60, tamanho, tamanho);
    }
    const textura = new THREE.CanvasTexture(c);
    textura.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: textura, side: THREE.BackSide, fog: false, toneMapped: false });
    const obj = new THREE.Mesh(new THREE.SphereGeometry(85, 48, 28), material);
    return { obj, props: {} };
  },
};

