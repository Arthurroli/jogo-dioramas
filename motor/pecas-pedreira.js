// Pedreira-piscina em diorama (Claude, 03/12/2026): réplica em Three.js do vídeo de @SolutionB2u (X, 01/12/2026):
// bloco isométrico de pedra calcária, piscina natural turquesa com corte de vidro, árvore com balanço, deck com
// toalhas, grade com bicicleta, heras e samambaias. Peças "ped_*". Coordenadas: diorama em x 0..10, z 0..10, y para cima.
// ped_muro (blocos de pedra) · ped_escada · ped_agua (superfície + vidro frontal + fundo, cáusticas animadas)
// ped_arvore (tronco, raízes, galho do balanço, copa) · ped_folhagem (hera, samambaia, arbusto) · ped_balanco
// ped_grade · ped_bicicleta · ped_toalha · ped_passaro
// Pedra abaixo do nível da água (dentro da piscina) ganha tom e cáusticas pelo mesmo shader (aguaNaPedra).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';
import { criarPasseCausticas, GLSL_CAUSTICAS_REAIS, VERTICE_SUPERFICIE } from './agua-causticas.js';

const U = { uT: { value: 0 }, uNivel: { value: 4.6 }, uMin: { value: new THREE.Vector2(2.55, 2.35) }, uMax: { value: new THREE.Vector2(9.95, 9.95) } };
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function tex(w, h, pintar, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// cáustica clássica (iterativa), 0..1 em linhas claras
const GLSL_CAUST = `
float caust(vec2 p, float t){
  p = mod(p * 6.28318, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 5; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 5.0; c = 1.17 - pow(c, 1.4);
  return pow(clamp(pow(abs(c), 8.0), 0.0, 1.0), 2.2) * 1.4;
}
// nitidez (04/12): linha fina e recortada em vez de mancha borrada
float caustN(vec2 p, float t){ return smoothstep(0.03, 0.42, caust(p, t)); }
`;

// tom de água + cáusticas em qualquer superfície dentro da piscina e abaixo do nível
function aguaNaPedra(m) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMundo = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vMundo; uniform float uT; uniform float uNivel; uniform vec2 uMin; uniform vec2 uMax;\n' + GLSL_CAUST + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if (vMundo.y < uNivel - 0.02 && vMundo.x > uMin.x && vMundo.x < uMax.x && vMundo.z > uMin.y && vMundo.z < uMax.y) {
        float prof = clamp((uNivel - vMundo.y) / uNivel, 0.0, 1.0);
        vec3 agua = mix(vec3(0.010, 0.140, 0.095), vec3(0.002, 0.040, 0.030), prof);
        vec3 c = mix(gl_FragColor.rgb * vec3(0.25, 0.75, 0.55), agua, 0.5 + 0.4 * prof);
        // projeção pela face: piso usa xz, parede usa (lateral, y) — antes a parede esticava a cáustica em riscos
        vec3 nW = normalize(cross(dFdx(vMundo), dFdy(vMundo)));
        vec2 pc = abs(nW.y) > 0.6 ? vMundo.xz : vec2(abs(nW.x) > abs(nW.z) ? vMundo.z : vMundo.x, vMundo.y);
        float k = caustN(pc * 0.6, uT * 0.55);
        c += k * vec3(0.24, 0.85, 0.60) * (0.75 - 0.45 * prof);
        gl_FragColor.rgb = c;
      } else if (vMundo.y < uNivel + 0.24 && vMundo.x > uMin.x - 0.12 && vMundo.x < uMax.x + 0.12 && vMundo.z > uMin.y - 0.12 && vMundo.z < uMax.y + 0.12) {
        float u = clamp((vMundo.y - uNivel) / 0.24, 0.0, 1.0); // faixa molhada logo acima da água
        gl_FragColor.rgb *= mix(vec3(0.55, 0.60, 0.58), vec3(1.0), smoothstep(0.0, 1.0, u));
      }`);
  };
  m.customProgramCacheKey = () => 'aguaNaPedra';
  return m;
}

function ativarCausticasReais(scene, s, nivel, sup, vidroMat) {
  const locais = THREE.UniformsUtils.clone(U);
  const passe = criarPasseCausticas(s.area, nivel, locais.uMax.value, locais.uT);
  const uniformes = { ...locais, ...passe.amostra };
  Object.assign(sup.material.uniforms, locais);
  Object.assign(vidroMat.uniforms, uniformes);

  const [x0, x1, z0, z1] = s.area;
  sup.geometry.dispose();
  sup.geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 128, 128).rotateX(-Math.PI / 2);
  sup.material.vertexShader = VERTICE_SUPERFICIE;
  vidroMat.fragmentShader = GLSL_CAUSTICAS_REAIS + vidroMat.fragmentShader
    .replace(GLSL_CAUST, '')
    .replace(/float k = caustN\(vec2\(vM\.x \+ vM\.z, vM\.y\)[^;]+;\s*c \+= [^;]+;/,
      'c += vec3(0.22, 0.85, 0.58) * causticaNaVertical(vM, uNivel);')
    .replace('smoothstep(0.035, 0.0, uNivel - vM.y)', '(1.0 - smoothstep(0.0, 0.035, uNivel - vM.y))');

  // Os clones preservam o tom submerso e interpolam a luz conforme a inclinação da face.
  const anterior = scene.onBeforeRender;
  let instalado = false;
  scene.onBeforeRender = function (renderer, ...args) {
    if (!instalado) {
      const clones = new Map();
      const trocar = (m) => {
        if (m?.customProgramCacheKey() !== 'aguaNaPedra') return m;
        if (clones.has(m)) return clones.get(m);
        const clone = m.clone();
        clone.onBeforeCompile = (sh, r) => {
          m.onBeforeCompile(sh, r);
          Object.assign(sh.uniforms, uniformes);
          sh.fragmentShader = GLSL_CAUSTICAS_REAIS + sh.fragmentShader
            .replace(GLSL_CAUST, '')
            .replace(/\/\/ projeção pela face:[^\n]+\s*vec3 nW = [^;]+;\s*vec2 pc = [^;]+;\s*float k = caustN\(pc \* 0\.6, uT \* 0\.55\);/, `vec3 nW = cross(dFdx(vMundo), dFdy(vMundo));
        nW /= max(length(nW), 0.00000001);
        float horizontal = smoothstep(0.5, 0.9, nW.y);
        float piso = clamp(2.0 * causticaReal(vMundo) * (0.75 - 0.45 * prof), 0.0, 0.9);
        float parede = causticaNaVertical(vMundo, uNivel);
        float k = mix(parede, piso, horizontal);`)
            .replace('c += k * vec3(0.24, 0.85, 0.60) * (0.75 - 0.45 * prof);',
              'c += k * vec3(0.24, 0.85, 0.60);');
        };
        clone.customProgramCacheKey = () => 'aguaNaPedra:causticasReais';
        clones.set(m, clone);
        return clone;
      };
      scene.traverse((o) => {
        if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(trocar) : trocar(o.material);
      });
      instalado = true;
    }
    passe.atualizar(renderer, scene);
    anterior.call(this, renderer, ...args);
  };
  return locais.uT;
}

// ---------- texturas ----------
let TEX = null;
function texturas() {
  if (TEX) return TEX;
  const pedra = tex(1024, 1024, (g, W, H) => {
    const r = rng(11); g.fillStyle = '#a59a83'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { // manchas de cor
      const x = r() * W, y = r() * H, s = 3 + r() * 40, q = r();
      g.fillStyle = q < 0.35 ? `rgba(90,80,60,${0.05 + r() * 0.12})` : q < 0.7 ? `rgba(225,215,185,${0.05 + r() * 0.12})` : `rgba(120,120,110,${0.05 + r() * 0.1})`;
      g.beginPath(); g.ellipse(x, y, s, s * (0.3 + r() * 0.7), r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 160; i++) { // escorridos verticais escuros
      const x = r() * W, y = r() * H, l = 60 + r() * 260, w = 2 + r() * 10;
      const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(55,50,40,${0.15 + r() * 0.2})`); gr.addColorStop(1, 'rgba(55,50,40,0)');
      g.fillStyle = gr; g.fillRect(x, y, w, l);
    }
    for (let i = 0; i < 160; i++) { // fendas
      g.strokeStyle = `rgba(40,34,26,${0.25 + r() * 0.35})`; g.lineWidth = 1 + r() * 2; g.beginPath();
      let x = r() * W, y = r() * H; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += (r() - 0.3) * 40; g.lineTo(x, y); } g.stroke();
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,26,20,${0.2 + r() * 0.4})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); } // poros
  });
  const musgo = tex(1024, 1024, (g, W, H) => {
    const r = rng(12); g.fillStyle = '#a19883'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1500; i++) { const x = r() * W, y = r() * H, s = 3 + r() * 30; g.fillStyle = `rgba(215,205,170,${0.06 + r() * 0.1})`; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { // tufos de musgo
      const cx = r() * W, cy = r() * H, n = 8 + r() * 30, e = 10 + r() * 45;
      for (let k = 0; k < n; k++) { const x = cx + (r() - 0.5) * e * 2, y = cy + (r() - 0.5) * e * 2, s = 2 + r() * 9; const q = r();
        g.fillStyle = q < 0.5 ? `rgba(92,120,40,${0.5 + r() * 0.4})` : q < 0.8 ? `rgba(130,150,55,${0.5 + r() * 0.4})` : `rgba(60,85,30,${0.6})`; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 80; i++) { g.strokeStyle = `rgba(40,34,26,${0.3})`; g.lineWidth = 1.5; g.beginPath(); let x = r() * W, y = r() * H; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  });
  const areia = tex(512, 512, (g, W, H) => {
    const r = rng(13); g.fillStyle = '#d9a35e'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i++) { const x = r() * W, y = r() * H, s = 20 + r() * 70; g.fillStyle = r() < 0.5 ? `rgba(240,200,140,${0.08 + r() * 0.12})` : `rgba(170,115,60,${0.06 + r() * 0.1})`; g.beginPath(); g.ellipse(x, y, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(150,100,50,${0.12 + r() * 0.12})`; g.lineWidth = 1 + r() * 2; g.beginPath(); let x = r() * W, y = r() * H; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += 10 + r() * 20; y += (r() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); } // marcas de vento
    for (let i = 0; i < 6000; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,220,160,${r() * 0.35})` : `rgba(140,90,40,${r() * 0.3})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  });
  const fundo = tex(512, 512, (g, W, H) => { // seixos do fundo
    const r = rng(14); g.fillStyle = '#7d8a6c'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, s = 4 + r() * 14, v = 90 + r() * 90; g.fillStyle = `rgb(${v},${v * 1.02},${v * 0.85})`; g.beginPath(); g.ellipse(x, y, s, s * (0.6 + r() * 0.4), r() * 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 2, y + 3, s, s * 0.5, 0, 0, 3.14); g.fill(); }
  });
  // folhas (alfa): várias folhas num cartão
  const folha = (seed, tipo) => tex(256, 256, (g, W, H) => {
    const r = rng(seed); g.clearRect(0, 0, W, H);
    const n = tipo === 'hera' ? 7 : tipo === 'samambaia' ? 1 : 9;
    if (tipo === 'samambaia') { // fronde: talo + folíolos
      g.strokeStyle = '#4a6a20'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, H); g.quadraticCurveTo(W / 2 + 10, H / 2, W / 2, 6); g.stroke();
      for (let k = 0; k < 22; k++) { const y = H - 14 - k * 10.5, l = 60 * Math.sin(Math.PI * (k + 2) / 25);
        for (const sgn of [-1, 1]) { g.fillStyle = `rgb(${70 + r() * 30},${120 + r() * 40},${30 + r() * 20})`; g.beginPath(); g.ellipse(W / 2 + sgn * l / 2, y - 4, l / 2, 5, sgn * -0.35, 0, 7); g.fill(); } }
      return;
    }
    for (let i = 0; i < n; i++) {
      const x = 40 + r() * (W - 80), y = 40 + r() * (H - 80), a = r() * 6.28, L = tipo === 'hera' ? 30 + r() * 20 : 36 + r() * 30, Wd = L * (tipo === 'hera' ? 0.85 : 0.45);
      g.save(); g.translate(x, y); g.rotate(a);
      const v = r(); g.fillStyle = `rgb(${120 + v * 70},${158 + v * 60},${45 + v * 30})`;
      g.beginPath(); g.moveTo(0, -L); g.quadraticCurveTo(Wd, -L * 0.2, 0, L * 0.6); g.quadraticCurveTo(-Wd, -L * 0.2, 0, -L); g.fill();
      g.strokeStyle = 'rgba(40,60,15,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -L); g.lineTo(0, L * 0.6); g.stroke();
      g.restore();
    }
  }, false);
  TEX = { pedra, musgo, areia, fundo, folha: folha(21, 'arvore'), hera: folha(22, 'hera'), samambaia: folha(23, 'samambaia') };
  return TEX;
}

let MAT = null;
function materiais() {
  if (MAT) return MAT;
  const T = texturas();
  const lado = aguaNaPedra(new THREE.MeshStandardMaterial({ map: T.pedra, color: '#ffffff', roughness: 0.92, vertexColors: true }));
  const topo = aguaNaPedra(new THREE.MeshStandardMaterial({ map: T.musgo, color: '#ffffff', roughness: 0.95, vertexColors: true }));
  const deck = new THREE.MeshStandardMaterial({ map: T.areia, color: '#ffffff', roughness: 0.9, vertexColors: true });
  MAT = { lado, topo, deck };
  return MAT;
}

// bloco com quinas chanfradas (acabamento 03/12), UV em metros (textura de 3 m, projeção pela face),
// tom próprio por bloco e sombra de contato na base (cor de vértice)
function bloco(w, h, d, r, topoMat = 'topo') {
  w = Math.max(0.04, Math.abs(w)); h = Math.max(0.04, Math.abs(h)); d = Math.max(0.04, Math.abs(d)); // sobras de fiada podem vir ~0 ou negativas
  const raio = Math.min(0.07, Math.min(w, h, d) * 0.22);
  const geo = raio < 0.02 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, raio);
  const pos = geo.attributes.position, nrm = geo.attributes.normal, n = pos.count;
  const uv = geo.attributes.uv, esc = 1 / 3, ox = r() * 5, oy = r() * 5;
  const v = 0.82 + r() * 0.3, tinta = [v * (0.97 + r() * 0.06), v, v * (0.92 + r() * 0.08)];
  const cor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, x * esc + ox, z * esc + oy); else if (ax >= az) uv.setXY(i, z * esc + ox, y * esc + oy); else uv.setXY(i, x * esc + ox, y * esc + oy);
    const base = THREE.MathUtils.smoothstep(y, -h / 2, -h / 2 + Math.min(0.55, h * 0.6)), k = 0.68 + 0.32 * base; // base mais escura
    cor[i * 3] = tinta[0] * k; cor[i * 3 + 1] = tinta[1] * k; cor[i * 3 + 2] = tinta[2] * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  const M = materiais();
  return sombra(new THREE.Mesh(geo, [M.lado, M.lado, M[topoMat], M.lado, M.lado, M.lado]));
}

export const PECAS_PEDREIRA = {
  // Muro de blocos: caixa [x0,x1]×[y0,y1]×[z0,z1] dividida em fiadas e blocos irregulares (recuo e altura variando).
  // s.caixa: [x0,x1,y0,y1,z0,z1] · s.fiada: altura média (m) · s.bloco: comprimento médio · s.recuo · s.topo: 'topo'|'deck'
  // s.irregular: variação da altura da última fiada (m)
  ped_muro(ctx, s) {
    const [x0, x1, y0, y1, z0, z1] = s.caixa, r = rng(s.seed ?? 1), g = new THREE.Group();
    const fi = s.fiada ?? 1.1, bl = s.bloco ?? 1.5, rec = s.recuo ?? 0.16, irr = s.irregular ?? 0.25;
    const H = y1 - y0, nF = Math.max(1, Math.round(H / fi));
    const alongX = (x1 - x0) >= (z1 - z0);
    const L = alongX ? x1 - x0 : z1 - z0, P = alongX ? z1 - z0 : x1 - x0, a0 = alongX ? x0 : z0, p0 = alongX ? z0 : x0;
    const nP = Math.max(1, Math.round(P / (s.prof_bloco ?? 1.6)));
    { const r2 = rng((s.seed ?? 1) + 99), k = rec + 0.06, h = (y1 - y0) - 0.35; // núcleo: tapa frestas entre blocos
      const m = bloco(x1 - x0 - 2 * k, h, z1 - z0 - 2 * k, r2); m.position.set((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2); m.castShadow = false; g.add(m); }
    let y = y0;
    for (let f = 0; f < nF; f++) {
      const ultima = f === nF - 1, hF = ultima ? y1 - y : (H / nF) * (0.85 + r() * 0.3);
      for (let j = 0; j < nP; j++) {
        const pA = p0 + (P / nP) * j, pB = p0 + (P / nP) * (j + 1);
        let a = a0;
        while (a < a0 + L - 0.05) {
          let l = bl * (0.6 + r() * 0.8); if (a + l > a0 + L - 0.4) l = a0 + L - a;
          const re = () => r() * rec, h = hF + (ultima ? (r() - 0.6) * irr : 0);
          const w = l - re() * 0.5, d = (pB - pA) - re();
          const m = bloco(alongX ? w : d, h - r() * 0.04, alongX ? d : w, r, ultima ? (s.topo ?? 'topo') : 'topo');
          const ca = a + l / 2 + (r() - 0.5) * rec * 0.5, cp = (pA + pB) / 2 + (r() - 0.5) * rec;
          m.position.set(alongX ? ca : cp, y + h / 2, alongX ? cp : ca);
          m.rotation.y = (r() - 0.5) * (s.giro ?? 0.025);
          g.add(m); a += l;
        }
      }
      y += hF;
    }
    return { obj: g, props: {} };
  },

  // Escada de pedra: degraus de (de) até (ate), cada um um bloco. s.de [x,y,z], s.ate [x,y,z], s.largura, s.n
  ped_escada(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 3), n = s.n ?? 8, [ax, ay, az] = s.de, [bx, by, bz] = s.ate;
    const dx = (bx - ax) / n, dy = (by - ay) / n, dz = (bz - az) / n, larg = s.largura ?? 1.1;
    const passo = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) {
      const top = ay + dy * (i + 1), base = s.base ?? ay - 0.4;
      const m = bloco(larg, top - base, passo * 1.05, r); m.position.set(ax + dx * (i + 0.5), (top + base) / 2, az + dz * (i + 0.5)); m.rotation.y = ang; g.add(m);
    }
    return { obj: g, props: {} };
  },

  // Água: superfície transparente com cáusticas, vidro frontal com degradê de profundidade, fundo de seixos.
  // s.area [x0,x1,z0,z1] · s.nivel · s.frente: [[x0,x1,z]] faces de vidro voltadas para +z · s.lado: [[z0,z1,x]] faces voltadas para +x
  ped_agua(ctx, s) {
    const [x0, x1, z0, z1] = s.area, N = s.nivel ?? 4.6; U.uNivel.value = N;
    U.uMin.value.set(x0 - 0.05, z0 - 0.05); const tm = s.tom_max ?? [x1 - 0.05, z1 - 0.05]; U.uMax.value.set(tm[0], tm[1]);
    const g = new THREE.Group(), T = texturas();
    // fundo de seixos (recebe o tom de água pelo shader)
    const fundoGeo = new THREE.BoxGeometry(x1 - x0, 0.3, z1 - z0); const fuv = fundoGeo.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * (x1 - x0) / 1.5, fuv.getY(i) * (z1 - z0) / 1.5);
    const fundo = sombra(new THREE.Mesh(fundoGeo, aguaNaPedra(new THREE.MeshStandardMaterial({ map: T.fundo, roughness: 1 }))), false, true);
    fundo.position.set((x0 + x1) / 2, 0.15, (z0 + z1) / 2); g.add(fundo);
    // superfície
    const supMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...U, uCam: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 vM; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vM = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vM; uniform float uT; uniform vec2 uMin; uniform vec2 uMax;\n${GLSL_CAUST}
        float h(vec2 p){ return sin(p.x*1.7+uT*1.1)*0.5 + sin(p.y*2.3-uT*0.9)*0.5 + sin((p.x+p.y)*3.1+uT*1.7)*0.3; }
        void main(){
          vec2 p = vM.xz;
          if (p.x > uMax.x + 0.1 || p.y > uMax.y + 0.1) discard; // sob os blocos: não vazar pelas frestas
          // nitidez (04/12): rede de cáustica mais fina e recortada; base mais transparente para ler o fundo e quem nada
          float k = caustN(p * 0.46, uT * 0.5), k2 = caustN(p * 0.8 + 3.7, uT * 0.7);
          float ond = h(p) * 0.5 + 0.5;
          vec3 c = mix(vec3(0.004, 0.07, 0.05), vec3(0.02, 0.16, 0.11), ond * 0.6);
          c += vec3(0.32, 0.85, 0.62) * (k * 0.6 + k2 * 0.3);
          float a = 0.22 + 0.36 * k + 0.1 * k2 + 0.06 * ond;
          // espuma fina junto às bordas (linha d'água), recortada por ruído
          float dB = min(min(p.x - uMin.x, uMax.x - p.x), min(p.y - uMin.y, uMax.y - p.y));
          float esp = (1.0 - smoothstep(0.0, 0.16, dB)) *(0.55 + 0.45 * sin(p.x * 9.0 + p.y * 7.0 + uT * 1.3) * sin(p.x * 4.1 - p.y * 5.3 - uT * 0.8));
          esp = clamp(esp, 0.0, 1.0);
          c = mix(c, vec3(0.80, 0.95, 0.90), esp * 0.7); a = max(a, esp * 0.85);
          // brilho do sol nas cristas
          float gl = smoothstep(0.82, 0.95, clamp(ond, 0.0, 1.0)) * k2; // clamp: pow de negativo = NaN (mancha preta)
          c += vec3(1.0, 0.97, 0.88) * gl * 0.9; a = max(a, gl * 0.8);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    });
    const sup = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1).rotateX(-Math.PI / 2), supMat);
    sup.position.set((x0 + x1) / 2, N, (z0 + z1) / 2); sup.renderOrder = 3; g.add(sup);
    // vidro (corte): degradê de profundidade + cáusticas + reflexo
    const vidroMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U },
      vertexShader: 'varying vec3 vM; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vM = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vM; uniform float uT; uniform float uNivel;\n${GLSL_CAUST}
        void main(){
          float prof = clamp((uNivel - vM.y) / uNivel, 0.0, 1.0);
          vec3 c = mix(vec3(0.012, 0.15, 0.10), vec3(0.002, 0.035, 0.028), pow(prof, 0.7));
          float k = caustN(vec2(vM.x + vM.z, vM.y) * 0.6, uT * 0.5), k2 = caustN(vec2(vM.x + vM.z, vM.y) * 1.05 + 2.1, uT * 0.65);
          c += vec3(0.22, 0.85, 0.58) * (k * 0.6 + k2 * 0.3) * (0.9 - 0.6 * prof);
          float borda = smoothstep(0.035, 0.0, uNivel - vM.y) * 0.45; // linha d'água fina e definida no vidro
          c += borda;
          gl_FragColor = vec4(c, 0.86 + 0.12 * prof);
          #include <colorspace_fragment>
        }`,
    });
    for (const [a, b, z] of s.frente ?? []) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, N - 0.02), vidroMat); m.position.set((a + b) / 2, N / 2, z); m.renderOrder = 2; g.add(m); }
    for (const [a, b, x] of s.lado ?? []) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, N - 0.02), vidroMat); m.rotation.y = Math.PI / 2; m.position.set(x, N / 2, (a + b) / 2); m.renderOrder = 2; g.add(m); }
    // aresta brilhante do vidro
    const arestas = new THREE.LineBasicMaterial({ color: '#bff5e6', transparent: true, opacity: 0.35 });
    for (const [a, b, z] of s.frente ?? []) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a, N, z), new THREE.Vector3(b, N, z)]), arestas));
    if (s.causticas === 'reais') {
      const tempo = ativarCausticasReais(ctx.scene, s, N, sup, vidroMat);
      return { obj: g, props: {}, tick(t) { tempo.value = t; } };
    }
    return { obj: g, props: {}, tick(t) { U.uT.value = t; } };
  },

  // Folhagem por cartões de folha (InstancedMesh). s.nuvens: [{c:[x,y,z], r:[rx,ry,rz], n}] · s.folha arvore|hera|samambaia
  // s.tam: tamanho do cartão · s.cores: [clara, escura] · s.vento: balanço · s.achatar_no: [eixo, valor] (hera colada na parede)
  ped_folhagem(ctx, s) {
    const T = texturas(), tipo = s.folha ?? "arvore", r = rng(s.seed ?? 7);
    const map = tipo === 'hera' ? T.hera : tipo === 'samambaia' ? T.samambaia : T.folha;
    // translucidez leve (emissivo pelo próprio mapa): o verso da folha contra o sol não fica preto
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: '#ffffff',
      emissive: '#ffffff', emissiveMap: map, emissiveIntensity: s.translucidez ?? 0.12 });
    const total = (s.nuvens ?? []).reduce((a, n) => a + (n.n ?? 200), 0);
    const geo = new THREE.PlaneGeometry(1, 1); if (tipo === 'samambaia') geo.translate(0, 0.5, 0);
    const inst = sombra(new THREE.InstancedMesh(geo, mat, total), true, tipo !== 'samambaia');
    // sombra com o recorte da folha (antes o cartão inteiro virava um quadrado de sombra)
    inst.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45 });
    const c1 = new THREE.Color(s.cores?.[0] ?? '#9ab845'), c2 = new THREE.Color(s.cores?.[1] ?? '#3c6a1e');
    const base = []; const dummy = new THREE.Object3D(); let i = 0;
    for (const nv of s.nuvens ?? []) {
      // hera de parede: cortina de fios caindo do alto (acabamento 03/12), mais densa em cima e com pontas irregulares
      const cortina = nv.parede && nv.cortina !== false, fios = [];
      if (cortina) { const latR = nv.parede[0] === 'x' ? nv.r[2] : nv.r[0], nF = Math.max(3, Math.round(latR * 2 / 0.22));
        for (let j = 0; j < nF; j++) fios.push({ o: -1 + (2 * (j + 0.5)) / nF + (r() - 0.5) * 0.15, L: 0.35 + r() * 0.65 }); }
      for (let k = 0; k < (nv.n ?? 200); k++) {
        if (cortina) {
          const fio = fios[Math.floor(r() * fios.length)], desce = Math.pow(r(), 1.3) * fio.L * 2 * nv.r[1];
          const larg = 1 + 0.6 * (1 - desce / (2 * nv.r[1])), lat = (fio.o + (r() - 0.5) * 0.14 * larg), nor = (r() - 0.5) * 2;
          const y = nv.c[1] + nv.r[1] - desce;
          if (nv.parede[0] === 'x') dummy.position.set(nv.c[0] + nor * nv.r[0], y, nv.c[2] + lat * nv.r[2]);
          else dummy.position.set(nv.c[0] + lat * nv.r[0], y, nv.c[2] + nor * nv.r[2]);
        } else {
        let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1);
        const casca = nv.casca ?? 0.55; const len = Math.hypot(x, y, z) || 1; const f = casca + (1 - casca) * len; // mais folhas perto da casca
        dummy.position.set(nv.c[0] + x / len * f * nv.r[0], nv.c[1] + y / len * f * nv.r[1], nv.c[2] + z / len * f * nv.r[2]);
        }
        const y = (dummy.position.y - nv.c[1]) / (nv.r[1] || 1);
        const tam = (s.tam ?? 0.6) * (0.7 + r() * 0.6) * (cortina ? 0.85 : 1);
        if (tipo === 'samambaia') { dummy.rotation.set(-(0.5 + r() * 0.9), r() * 6.28, 0, 'YXZ'); dummy.scale.set(tam * 0.45, tam, 1); }
        else if (nv.parede) { const [ex] = nv.parede; dummy.rotation.set(ex === 'x' ? 0 : (r() - 0.5) * 0.8, ex === 'x' ? Math.PI / 2 + (r() - 0.5) * 0.8 : (r() - 0.5) * 0.8, r() * 6.28); dummy.scale.setScalar(tam); }
        else { dummy.rotation.set(r() * 6.28, r() * 6.28, r() * 6.28); dummy.scale.setScalar(tam); }
        dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
        const altura = (y + 1) / 2; inst.setColorAt(i, c2.clone().lerp(c1, Math.min(1, altura * 0.8 + r() * 0.35)));
        base.push({ p: dummy.position.clone(), q: dummy.quaternion.clone(), s: dummy.scale.clone(), fase: r() * 6.28 }); i++;
      }
    }
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    const vento = s.vento ?? 0.04, q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4();
    return { obj: inst, props: {}, tick(t) {
      if (!vento) return;
      for (let j = 0; j < base.length; j++) { const b = base[j];
        e.set(Math.sin(t * 1.3 + b.fase) * vento * 3, 0, Math.sin(t * 1.7 + b.fase * 1.3) * vento * 3); q.setFromEuler(e).premultiply(b.q);
        m4.compose(b.p.clone().add(new THREE.Vector3(Math.sin(t * 0.9 + b.fase) * vento, 0, Math.cos(t * 1.1 + b.fase) * vento * 0.6)), q, b.s); inst.setMatrixAt(j, m4); }
      inst.instanceMatrix.needsUpdate = true;
    } };
  },

  // Árvore: tronco e galhos (tubos), raízes descendo a parede, galho comprido do balanço. A copa é ped_folhagem.
  // s.galhos: [[pontos...], raio0, raio1] · s.cor
  ped_arvore(ctx, s) {
    const g = new THREE.Group(), T = texturas();
    // casca (acabamento 03/12): fissuras verticais finas e onduladas, placas claras entre elas, líquen
    const casca = tex(512, 1024, (c, W, H) => { const r = rng(31); c.fillStyle = '#5e4c3a'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H; c.fillStyle = `rgba(${150 + r() * 40},${132 + r() * 30},${105 + r() * 25},${0.10 + r() * 0.18})`; c.beginPath(); c.ellipse(x, y, 3 + r() * 9, 14 + r() * 40, 0, 0, 7); c.fill(); }
      for (let i = 0; i < 140; i++) { let x = r() * W, y = -20; c.strokeStyle = `rgba(28,21,15,${0.45 + r() * 0.4})`; c.lineWidth = 1.5 + r() * 3.5; c.beginPath(); c.moveTo(x, y);
        while (y < H + 20) { y += 20 + r() * 40; x += (r() - 0.5) * 10; c.lineTo(x, y); } c.stroke(); }
      for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H; c.fillStyle = `rgba(${120 + r() * 30},${140 + r() * 30},${80},${0.18 + r() * 0.2})`; c.beginPath(); c.ellipse(x, y, 6 + r() * 16, 6 + r() * 20, r() * 3, 0, 7); c.fill(); } });
    casca.repeat.set(1, 2);
    const mat = new THREE.MeshStandardMaterial({ map: casca, color: s.cor ?? '#ffffff', roughness: 0.95 });
    const SEG = 48, RAD = 14;
    for (const [pts, r0, r1] of s.galhos ?? []) {
      const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const geo = new THREE.TubeGeometry(curva, SEG, 1, RAD, false);
      const pos = geo.attributes.position, nrm = geo.attributes.normal; // afina ao longo do tubo; base alarga (coleto)
      for (let i = 0; i < pos.count; i++) { const u = Math.floor(i / (RAD + 1)) / SEG, pc = curva.getPointAt(Math.min(1, u)); const rad = (r0 + (r1 - r0) * u) * (1 + 0.35 * Math.pow(1 - u, 6));
        const n = new THREE.Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)); pos.setXYZ(i, pc.x + n.x * rad, pc.y + n.y * rad, pc.z + n.z * rad); }
      geo.computeVertexNormals(); g.add(sombra(new THREE.Mesh(geo, mat)));
    }
    return { obj: g, props: {} };
  },

  // Balanço: duas cordas presas no galho (s.ponto) e assento; pêndulo com amplitude s.amp (graus) e período s.periodo.
  // s.ator: id de um ator "humano" sentado, que acompanha o assento.
  ped_balanco(ctx, s) {
    const piv = new THREE.Group(); piv.position.set(...s.ponto);
    const L = s.comprimento ?? 5.8, larg = 0.45;
    const corda = new THREE.MeshStandardMaterial({ color: '#cbb894', roughness: 1 });
    for (const sx of [-1, 1]) { const c = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L, 5), corda)); c.position.set(sx * larg / 2, -L / 2, 0); piv.add(c); }
    const assento = sombra(new THREE.Mesh(new THREE.BoxGeometry(larg + 0.1, 0.05, 0.22), new THREE.MeshStandardMaterial({ color: '#6b4f33', roughness: 0.9 })));
    assento.position.set(0, -L, 0); piv.add(assento);
    piv.rotation.y = THREE.MathUtils.degToRad(s.rumo ?? 0);
    const amp = THREE.MathUtils.degToRad(s.amp ?? 16), per = s.periodo ?? 3.4, ponto = new THREE.Vector3(), alvo = new THREE.Vector3();
    return { obj: piv, props: {}, tick(t) {
      piv.rotation.x = amp * Math.sin((t / per) * Math.PI * 2);
      const ator = s.ator && ctx.entidades[s.ator];
      if (ator) { piv.updateMatrixWorld(true); ponto.set(0, -L + (s.ajuste_y ?? -0.42), s.ajuste_z ?? 0.12).applyMatrix4(piv.matrixWorld);
        ator.obj.position.copy(ponto); ator.obj.rotation.set(piv.rotation.x, piv.rotation.y + Math.PI * (s.de_costas ? 1 : 0), 0, 'YXZ'); }
    } };
  },

  // Grade de alambrado: postes + tela em losango. s.pontos [[x,y,z], ...] · s.altura
  ped_grade(ctx, s) {
    const g = new THREE.Group(), A = s.altura ?? 1.2;
    const tela = tex(128, 128, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(205,210,205,0.9)'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W / 2, 0); c.lineTo(W, H / 2); c.lineTo(W / 2, H); c.closePath(); c.stroke(); });
    const mt = new THREE.MeshStandardMaterial({ map: tela, transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.5 });
    const mp = new THREE.MeshStandardMaterial({ color: '#9aa09c', metalness: 0.5, roughness: 0.45 });
    const P = s.pontos.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i < P.length; i++) {
      const poste = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, A, 6), mp)); poste.position.copy(P[i]).add(new THREE.Vector3(0, A / 2, 0)); g.add(poste);
      if (i === P.length - 1) break;
      const a = P[i], b = P[i + 1], L = a.distanceTo(b);
      const t2 = tela.clone(); t2.repeat.set(L / 0.22, A / 0.22); t2.needsUpdate = true;
      const pano = new THREE.Mesh(new THREE.PlaneGeometry(L, A), mt.clone()); pano.material.map = t2;
      pano.position.copy(a).lerp(b, 0.5).add(new THREE.Vector3(0, A / 2, 0)); pano.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); g.add(pano);
      const cano = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L, 5), mp)); cano.position.copy(a).lerp(b, 0.5).add(new THREE.Vector3(0, A, 0));
      cano.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(cano);
    }
    return { obj: g, props: {} };
  },

  // Bicicleta simples (aro, quadro, guidão, selim). s.cor
  ped_bicicleta(ctx, s) {
    const g = new THREE.Group(), cor = new THREE.MeshStandardMaterial({ color: s.cor ?? '#5a7fc0', metalness: 0.5, roughness: 0.4 }), preto = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.7 });
    const R = 0.34;
    for (const x of [-0.52, 0.52]) { const roda = sombra(new THREE.Mesh(new THREE.TorusGeometry(R, 0.025, 6, 24), preto)); roda.position.set(x, R, 0); g.add(roda);
      const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6), cor); cubo.rotation.x = Math.PI / 2; cubo.position.set(x, R, 0); g.add(cubo); }
    const tubo = (a, b, r = 0.02, m = cor) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const c = sombra(new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m));
      c.position.copy(A).lerp(B, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); g.add(c); };
    const pedal = [-0.05, R, 0], selim = [-0.15, 0.82, 0], guid = [0.38, 0.86, 0], frenteBaixo = [0.36, 0.7, 0];
    tubo(pedal, selim); tubo(pedal, frenteBaixo); tubo(selim, frenteBaixo); tubo([-0.52, R, 0], pedal); tubo([-0.52, R, 0], selim);
    tubo([0.52, R, 0], guid); tubo([0.38, 0.86, -0.22], [0.38, 0.86, 0.22], 0.015, preto);
    const banco = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.09), preto)); banco.position.set(-0.16, 0.86, 0); g.add(banco);
    return { obj: g, props: {} };
  },

  // Toalha listrada: placa fina; com s.dobra, metade desce pela borda (vertical). s.tam [w, d] · s.cores [fundo, listra]
  ped_toalha(ctx, s) {
    const g = new THREE.Group(), [w, d] = s.tam ?? [0.8, 1.7];
    const t = tex(256, 512, (c, W, H) => { c.fillStyle = s.cores?.[0] ?? '#2b3b66'; c.fillRect(0, 0, W, H); c.fillStyle = s.cores?.[1] ?? '#e8e8ea';
      for (let k = 0; k < 9; k++) c.fillRect(0, 40 + k * 52, W, 14); }, false);
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide });
    const plano = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, s.dobra ? d * 0.5 : d), m), true, true); plano.position.y = 0.012; if (s.dobra) plano.position.z = -d * 0.25; g.add(plano);
    if (s.dobra) { const desce = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, d * 0.6, 0.025), m)); desce.position.set(0, -d * 0.3 + 0.02, 0.01); g.add(desce); }
    return { obj: g, props: {} };
  },

  // Pássaro: silhueta de asas batendo, cruzando em arco. s.de, s.ate [x,y,z], s.inicio, s.dur
  ped_passaro(ctx, s) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#d8e4e6', side: THREE.DoubleSide });
    const asa = (sx) => { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.08), new THREE.Vector3(sx * 0.35, 0, 0), new THREE.Vector3(0, 0, 0.1)]); const a = new THREE.Mesh(geo, m); g.add(a); return a; };
    const e = asa(1), d = asa(-1); const corpo = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), m); corpo.scale.set(1, 0.8, 2); g.add(corpo);
    const A = new THREE.Vector3(...s.de), B = new THREE.Vector3(...s.ate), ini = s.inicio ?? 0, dur = s.dur ?? 10;
    return { obj: g, props: {}, tick(t) {
      const u = (t - ini) / dur; g.visible = u > 0 && u < 1; if (!g.visible) return;
      g.position.copy(A).lerp(B, u); g.position.y += Math.sin(u * Math.PI) * (s.arco ?? 1.5);
      g.lookAt(B.x, g.position.y, B.z);
      const bat = Math.sin(t * 14) * 0.7; e.rotation.z = bat; d.rotation.z = -bat;
    } };
  },
};
