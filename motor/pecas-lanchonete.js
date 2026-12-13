import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rng } from './util.js';

function texture(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.anisotropy = 8;
  return map;
}
const clay = (color, roughness = 0.8, map = null) => new THREE.MeshStandardMaterial({ color, roughness, map });
const flat = (color, map = null) => new THREE.MeshBasicMaterial({ color, map });
function mesh(group, geometry, material, x, y, z) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(x, y, z);
  piece.receiveShadow = true;
  piece.castShadow = true;
  group.add(piece);
  return piece;
}
const box = (g, m, x, y, z, w, h, d) => mesh(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);

function tiles(ceiling) {
  return texture(128, 128, (ctx, w, h) => {
    const random = rng(ceiling ? 7 : 99);
    ctx.fillStyle = ceiling ? '#777b6a' : '#84918a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1150; i++) {
      const size = 1 + random() * (ceiling ? 2 : 8);
      ctx.fillStyle = random() > 0.42 ? '#162a24' : '#c1cbbb';
      ctx.globalAlpha = 0.035 + random() * (ceiling ? 0.34 : 0.15);
      ctx.fillRect(random() * w, random() * h, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = ceiling ? '#464e45' : '#263c35';
    ctx.fillRect(0, 0, ceiling ? 5 : 10, h);
    ctx.fillRect(0, 0, w, ceiling ? 5 : 10);
  });
}
function surface(g, w, d, y, tile, ceiling = false) {
  const map = tiles(ceiling);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(w / tile, d / tile);
  const mat = clay('#ffffff', ceiling ? 0.93 : 0.49, map);
  if (!ceiling) {
    mat.transparent = true;
    mat.opacity = 0.71;
  }
  const plane = mesh(g, new THREE.PlaneGeometry(w, d), mat, 0, y, -1);
  plane.castShadow = false;
  plane.rotation.x = ceiling ? Math.PI / 2 : -Math.PI / 2;
  return plane;
}

function shell() {
  const g = new THREE.Group();
  surface(g, 7.6, 13, 3.05, 0.78, true);
  const floor = surface(g, 7.6, 13, 0.002, 0.28);
  floor.renderOrder = 1;
  const mirror = new Reflector(new THREE.PlaneGeometry(7.6, 13), {
    color: '#526b63', textureWidth: 420, textureHeight: 560,
  });
  mirror.position.set(0, 0, -1);
  mirror.rotation.x = -Math.PI / 2;
  g.add(mirror);
  box(g, clay('#53535e'), 0, 1.525, -7.51, 7.6, 3.05, 0.12);
  box(g, clay('#494c46'), -3.82, 1.525, -1, 0.12, 3.05, 13);
  const backsplash = tiles(true);
  backsplash.wrapS = backsplash.wrapT = THREE.RepeatWrapping;
  backsplash.repeat.set(23, 6);
  mesh(g, new THREE.PlaneGeometry(7.6, 1.95), clay('#77778b', 0.93, backsplash), 0, 1.43, -7.435).castShadow = false;
  box(g, clay('#675668'), 1.22, 1.00, -7.38, 0.91, 1.98, 0.06);
  box(g, clay('#44404d'), 0.91, 0.99, -7.33, 0.09, 0.037, 0.025);
  const vent = clay('#242b26');
  box(g, clay('#606657'), 0.28, 3.02, -0.9, 0.58, 0.045, 0.51);
  for (let i = 0; i < 7; i++) box(g, vent, 0.28, 2.99, -1.09 + i * 0.063, 0.48, 0.02, 0.022);
  return g;
}

function paneling(g, x, y, z, width, height, interval) {
  box(g, clay('#879582'), x, y, z, width, height, 0.095);
  const seam = clay('#5a6b5d');
  for (let u = -width / 2 + interval; u < width / 2; u += interval) {
    box(g, seam, x + u, y, z + 0.051, 0.012, height, 0.008);
  }
}

function sunset() {
  return texture(768, 320, (ctx, w, h) => {
    const sunsetGradient = ctx.createLinearGradient(0, 0, 0, h);
    sunsetGradient.addColorStop(0, '#361476');
    sunsetGradient.addColorStop(0.38, '#7438a7');
    sunsetGradient.addColorStop(0.72, '#dc6ead');
    sunsetGradient.addColorStop(1, '#ff9ba9');
    ctx.fillStyle = sunsetGradient;
    ctx.fillRect(0, 0, w, h);
    const random = rng(43);
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = i % 2 ? '#34245a1c' : '#eea4d313';
      ctx.fillRect(random() * w, 56 + random() * 188, 12 + random() * 140, 1 + random() * 5);
    }
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = row ? '#211d33' : '#39314d';
      for (let x = 0; x < w;) {
        const width = 12 + Math.floor(random() * 39);
        const y = 218 + random() * 46 + row * 21;
        ctx.fillRect(x, y, width, h - y);
        if (random() > 0.67) ctx.fillRect(x + 4, y - 9, width * 0.52, 9);
        x += width;
      }
    }
    ctx.fillStyle = '#32273e';
    for (const x of [132, 452, 655]) {
      ctx.fillRect(x, 204, 3, 92);
      ctx.fillRect(x - 15, 205, 31, 3);
    }
    for (const x of [30, 330, 584, 760]) {
      ctx.fillRect(x - 3, 216, 7, 104);
      for (let i = 0; i < 60; i++) {
        const dx = (random() - 0.5) * 78;
        const y = 205 + random() * 90;
        if (Math.abs(dx) < (y - 190) * 0.45) ctx.fillRect(x + dx, y, 4 + random() * 12, 4 + random() * 12);
      }
    }
  });
}

function windows() {
  const g = new THREE.Group();
  const frame = clay('#4e6259', 0.59);
  const trim = clay('#723329', 0.59);
  paneling(g, 0, 0.37, 0, 13, 0.73, 0.15);
  box(g, trim, 0, 0.76, 0.02, 13, 0.095, 0.15);
  box(g, clay('#64654d'), 0, 2.82, 0, 13, 0.46, 0.11);
  box(g, trim, 0, 3.011, 0.025, 13, 0.056, 0.12);
  for (const y of [0.84, 1.97, 2.56]) box(g, frame, 0, y, 0.03, 13, 0.058, 0.115);
  for (let x = -6.5; x <= 6.51; x += 1.625) box(g, frame, x, 1.69, 0.03, 0.075, 1.76, 0.115);
  box(g, clay('#5f6357'), -2.80, 1.70, 0.035, 0.48, 1.75, 0.14);
  box(g, clay('#313a35'), -2.8, 1.64, 0.111, 0.30, 0.64, 0.016);
  box(g, clay('#716d5b'), -2.8, 1.64, 0.125, 0.245, 0.55, 0.012);
  const sky = flat('#ffffff', sunset());
  sky.fog = false;
  const scenery = mesh(g, new THREE.PlaneGeometry(20, 3.60), sky, 1.0, 1.96, -1.35);
  scenery.castShadow = false;
  return g;
}

function fluorescent() {
  const g = new THREE.Group();
  box(g, clay('#515b50'), 0, 0, 0, 0.91, 0.055, 0.76);
  const lamp = flat(new THREE.Color('#a5ffc9').multiplyScalar(1.6));
  for (const z of [-0.155, 0.155]) box(g, lamp, 0, -0.035, z, 0.84, 0.021, 0.254);
  return g;
}

function seat(s) {
  const g = new THREE.Group();
  const color = s.cor === 'amarelo' ? '#a29137' : '#a52d24';
  const plastic = clay(color, 0.29);
  const dark = clay('#212b29', 0.65);
  const profile = [
    [-0.24, 0.48], [-0.20, 0.45], [0.18, 0.45], [0.24, 0.50],
    [0.28, 0.88], [0.25, 0.92], [0.19, 0.91], [0.14, 0.55], [-0.24, 0.53],
  ];
  const shape = new THREE.Shape(profile.map(([z, y]) => new THREE.Vector2(-z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.40, bevelEnabled: true, bevelSize: 0.037, bevelThickness: 0.035, bevelSegments: 2,
  });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(-0.20, 0, 0);
  const vertex = geometry.getAttribute('position');
  for (let i = 0; i < vertex.count; i++) {
    const x = vertex.getX(i), y = vertex.getY(i);
    const rounding = Math.max(0, (y - 0.72) / 0.22);
    vertex.setX(i, x * (1 - rounding * 0.15));
    vertex.setZ(i, vertex.getZ(i) - 0.09 * (x / 0.23) ** 2);
  }
  geometry.computeVertexNormals();
  mesh(g, geometry, plastic, 0, 0, 0);
  box(g, dark, 0, 0.22, 0.04, 0.061, 0.44, 0.065);
  box(g, dark, 0, 0.03, 0.04, 0.22, 0.035, 0.18);
  const scar = clay(s.cor === 'amarelo' ? '#b7ac58' : '#ab5844');
  box(g, scar, -0.135, 0.79, 0.183, 0.016, 0.072, 0.004).rotation.x = -0.13;
  return g;
}

function laminate() {
  return texture(160, 128, (ctx, w, h) => {
    ctx.fillStyle = '#bdc2a7';
    ctx.fillRect(0, 0, w, h);
        const random = rng(64);
    for (let x = 0; x < w; x += 3 + Math.floor(random() * 7)) {
      if (random() < 0.42) continue;
      ctx.fillStyle = '#a0493c';
      ctx.fillRect(x, h - 3 - random() * 10, 4 + random() * 9, 4 + random() * 9);
    }
    for (let i = 0; i < 1050; i++) {
      const x = random() * w, y = random() * h;
      const edge = Math.min(x, y, w - x, h - y) < 7;
      ctx.fillStyle = edge ? '#953e36' : i % 4 ? '#95987a66' : '#a64d3b70';
      if (!edge && random() < 0.55) continue;
      ctx.fillRect(Math.floor(x), Math.floor(y), 1 + random() * (edge ? 8 : 4), 1 + random() * 3);
    }
  });
}
function table(s) {
  const g = new THREE.Group();
  const w = s.largura ?? 1.38, d = s.profundidade ?? 0.76;
  const metal = clay('#54626b', 0.29);
  const dark = clay('#182321', 0.53);
  box(g, dark, 0, 0.345, 0, 0.10, 0.69, 0.10);
  box(g, dark, 0, 0.025, 0, 0.46, 0.045, 0.28);
  box(g, metal, 0, 0.705, 0, w, 0.053, d);
  for (const y of [0.685, 0.703, 0.723]) box(g, clay('#9b9a9b', 0.42), 0, y, 0, w + 0.008, 0.006, d + 0.008);
  const top = mesh(g, new THREE.PlaneGeometry(w, d), clay('#ffffff', 0.49, laminate()), 0, 0.742, 0);
  top.rotation.x = -Math.PI / 2;
  return g;
}

function menu() {
  return texture(448, 94, (ctx, w, h) => {
    const random = rng(39);
    ctx.fillStyle = '#101d1a';
    ctx.fillRect(0, 0, w, h);
    for (let col = 0; col < 4; col++) {
      const x = col * 111;
      ctx.fillStyle = col === 0 ? '#292736' : '#182624';
      ctx.fillRect(x + 3, 4, 105, h - 8);
      if (col === 3) continue;
      for (let row = 0; row < 8; row++) {
        const y = 10 + row * 9;
        ctx.fillStyle = col === 2 && row % 3 === 0 ? '#bc499e' : row === 0 ? '#ae754e' : '#83908a';
        ctx.fillRect(x + 8, y, 19 + random() * 41, row === 0 ? 5 : 3);
        ctx.fillRect(x + 90, y, 8, 3);
      }
      if (col === 0) {
        ctx.fillStyle = '#d27250';
        ctx.fillRect(x + 8, 12, 84, 69);
        for (let i = 0; i < 90; i++) {
          ctx.fillStyle = ['#dc9b51', '#b55433', '#ac8b48', '#e8c27b'][i % 4];
          ctx.fillRect(x + 14 + random() * 73, 18 + random() * 56, 4 + random() * 15, 3 + random() * 8);
        }
      }
    }
  });
}

function counter() {
  const g = new THREE.Group();
  const slate = clay('#323d3a', 0.51);
  const steel = clay('#687b79', 0.31);
  paneling(g, 0, 0.50, 0.34, 3.9, 0.93, 0.14);
  box(g, slate, 0, 0.07, 0.335, 3.9, 0.13, 0.14);
  box(g, clay('#acb9a2', 0.57), 0, 1.005, 0.03, 4.03, 0.075, 0.85);
  box(g, slate, 0.46, 1.10, 0, 1.62, 0.12, 0.57);
  const glass = new THREE.MeshStandardMaterial({ color: '#8fbbbb', transparent: true, opacity: 0.22, roughness: 0.19 });
  box(g, slate, 0.46, 1.32, -0.02, 1.54, 0.028, 0.45);
  box(g, steel, 0.46, 1.335, 0.24, 1.59, 0.015, 0.06);
  const front = box(g, glass, 0.46, 1.35, 0.25, 1.54, 0.45, 0.022);
  front.castShadow = false;
  front.rotation.x = -0.19;
  for (const x of [-0.35, 1.27]) {
    const side = box(g, steel, x, 1.35, 0.25, 0.033, 0.49, 0.04);
    side.rotation.x = -0.19;
  }
  for (const y of [1.22, 1.57]) box(g, steel, 0.46, y, y > 1.3 ? 0.21 : 0.26, 1.61, 0.023, 0.052);
  box(g, slate, 1.66, 1.14, 0.05, 0.28, 0.20, 0.25);
  box(g, steel, -1.36, 1.38, -0.12, 0.94, 0.66, 0.56);
  for (const y of [1.15, 1.31, 1.48]) box(g, slate, -1.36, y, 0.169, 0.83, 0.095, 0.03);
  box(g, clay('#252b29'), -0.31, 2.54, -0.49, 3.95, 0.70, 0.10);
  mesh(g, new THREE.PlaneGeometry(3.88, 0.63), flat('#bbc1bc', menu()), -0.31, 2.54, -0.436);
  for (const x of [-1.8, 1.25]) box(g, slate, x, 2.93, -0.49, 0.04, 0.28, 0.04);
  return g;
}

export const PECAS_LANCHONETE = {
  lan_shell: () => ({ obj: shell() }),
  lan_janelas: () => ({ obj: windows() }),
  lan_fluorescente: () => ({ obj: fluorescent() }),
  lan_cadeira: (_ctx, spec) => ({ obj: seat(spec) }),
  lan_mesa: (_ctx, spec) => ({ obj: table(spec) }),
  lan_balcao: () => ({ obj: counter() }),
};

