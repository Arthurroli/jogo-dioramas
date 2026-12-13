// Estrada de terra à noite (Claude, 03/12/2026): teste de "curta em código" — um plano, uma luz, neblina.
// Tudo procedural: relevo com a estrada de terra vermelha (sulcos de pneu, poças), capim em instâncias com vento,
// árvores, postes com fios, cerca de arame, céu com nuvens e lua, caminhonete cujo farol acende a neblina
// (motor/neblina-volume.js). Peças "est_*". O relevo é compartilhado: est_terreno vem primeiro na cena.
// est_ceu · est_terreno · est_capim · est_arvores · est_postes · est_cerca · est_carro · est_preto
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';
import { NV, NV_GLSL } from './neblina-volume.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(x, y, s) { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
function ruido(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s = 0) => ruido(x, y, s) * 0.5 + ruido(x * 2.07, y * 2.07, s + 1) * 0.28 + ruido(x * 4.3, y * 4.3, s + 2) * 0.14 + ruido(x * 8.9, y * 8.9, s + 3) * 0.08;

// ---- traçado da estrada (z para -z, a câmera fica perto de z = 0) ----
const R = {
  X: [[14, 0], [-30, 0.8], [-70, -1.4], [-120, 0.2], [-165, 2.4], [-230, -3], [-320, -11], [-600, -24]],
  Y: [[14, 0], [-40, 0.15], [-90, 1.3], [-135, 3.8], [-160, 4.6], [-190, 3.5], [-240, 1.1], [-320, 0.3], [-600, 2]],
  meia: 2.2,
};
function curva(pts, z) { // Catmull-Rom em z (pontos em qualquer ordem)
  const p = [...pts].sort((a, b) => a[0] - b[0]);
  if (z <= p[0][0]) return p[0][1]; if (z >= p[p.length - 1][0]) return p[p.length - 1][1];
  let i = 1; while (z > p[i][0]) i++;
  const P0 = p[Math.max(0, i - 2)][1], P1 = p[i - 1][1], P2 = p[i][1], P3 = p[Math.min(p.length - 1, i + 1)][1];
  const t = (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
  return 0.5 * ((2 * P1) + (-P0 + P2) * t + (2 * P0 - 5 * P1 + 4 * P2 - P3) * t * t + (-P0 + 3 * P1 - 3 * P2 + P3) * t * t * t);
}
export const xc = (z) => curva(R.X, z), yc = (z) => curva(R.Y, z);
function alt(x, z) {
  const W = R.meia, d = x - xc(z), a = Math.abs(d), y0 = yc(z);
  const estrada = y0 - 0.035 * (d / W) ** 2 - 0.075 * Math.exp(-(((a - 0.82) / 0.2) ** 2)) + 0.04 * Math.exp(-((d / 0.24) ** 2)) + 0.014 * (fbm(x * 1.3, z * 1.3, 4) - 0.5);
  const vala = y0 - 0.06 - 0.5 * ss(W + 0.1, W + 1.3, a) * (1 - ss(W + 1.8, W + 4.2, a)) + 0.08 * (fbm(x * 0.7, z * 0.7, 5) - 0.5);
  const perto = a < W + 0.4 ? estrada * (1 - ss(W - 0.1, W + 0.4, a)) + vala * ss(W - 0.1, W + 0.4, a) : vala;
  const amp = 1.2 + 8 * ss(10, 140, a);
  const campo = y0 * (1 - 0.6 * ss(15, 90, a)) + (fbm(x * 0.012, z * 0.012, 11) - 0.5) * amp + (fbm(x * 0.11, z * 0.11, 12) - 0.5) * 0.35;
  return perto + (campo - perto) * ss(W + 3, W + 10, a);
}
export const altura = alt;
const ondeEstrada = (d) => 1 - ss(R.meia - 0.1, R.meia + 0.4, Math.abs(d));
const sulco = (d) => Math.exp(-(((Math.abs(d) - 0.82) / 0.22) ** 2));

// ---- GLSL comum (ruído 2D) ----
const G2 = /* glsl */`
float eH(vec2 p){ p = mod(p, 289.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float eN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(eH(i), eH(i+vec2(1,0)), u.x), mix(eH(i+vec2(0,1)), eH(i+vec2(1,1)), u.x), u.y); }
float eF(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a*eN(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
`;

const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };

export const PECAS_ESTRADA = {
  // Céu: cúpula em shader, nuvens baixas iluminadas pela lua, halo, estrelas nos buracos; horizonte = cor da neblina.
  // A luz do farol espalhada também aparece no céu (feixe acima da lombada antes do carro surgir).
  est_ceu(ctx, s) {
    const lua = new THREE.Vector3(...(s.lua ?? [-0.27, 0.16, -0.95])).normalize();
    const u = { ...NV, uLua: { value: lua }, uHor: { value: new THREE.Color(s.horizonte ?? '#1b2431') }, uZen: { value: new THREE.Color(s.zenite ?? '#04060a') },
      uNeb: { value: new THREE.Color(s.neblina ?? ctx.scene.fog?.color ?? '#10151c') }, uBrilho: { value: s.brilho ?? 1 }, uLuaTam: { value: s.lua_tam ?? 0.9995 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
      fragmentShader: NV_GLSL + G2 + /* glsl */`
        uniform vec3 uLua, uHor, uZen, uNeb; uniform float uBrilho, uLuaTam; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir); float el = d.y;
          vec3 col = mix(uHor, uZen, smoothstep(0.0, 0.45, el));
          float m = max(dot(d, uLua), 0.0);
          vec2 uv = d.xz / (max(d.y, 0.0) + 0.22) * 1.4;
          vec2 w = vec2(eF(uv*0.35 + vec2(nvT*0.006, 0.0)), eF(uv*0.35 + 5.2));
          float nuv = eF(uv*0.55 + w*1.6 + vec2(nvT*0.01, 0.0));
          float cob = smoothstep(0.38, 0.72, nuv);                       // cobertura de nuvem
          float fino = smoothstep(0.45, 0.62, eF(uv*2.2 + w*0.8));      // borda rasgada
          float luzN = pow(m, 30.0)*0.9 + pow(m, 6.0)*0.22 + 0.05;       // nuvem acesa perto da lua
          vec3 nuvem = mix(vec3(0.03,0.035,0.045), vec3(0.42,0.46,0.52), clamp(luzN*(0.5+0.6*fino), 0.0, 1.0));
          // estrelas onde não há nuvem
          vec3 qi = floor(d*420.0); vec3 hq = fract(qi*vec3(0.1031,0.1030,0.0973)); hq += dot(hq, hq.yxz+33.33); float h = fract((hq.x+hq.y)*hq.z);
          float est = step(0.9965, h) * smoothstep(0.08, 0.3, el) * (0.4 + 0.6*fract(h*91.7)) * (1.0 - smoothstep(0.1, 0.4, cob));
          col += vec3(0.75,0.8,0.95) * est * 0.5;
          // lua: disco com manchas + halo
          float disco = smoothstep(uLuaTam, uLuaTam + 0.00008, m);
          float mancha = eF((d.xy - uLua.xy)*260.0 + 4.0);
          col += vec3(0.9,0.92,1.0) * disco * (0.75 + 0.3*mancha) * 2.0;
          col += vec3(0.55,0.62,0.75) * (pow(m, 900.0)*0.8 + pow(m, 120.0)*0.16 + pow(m, 12.0)*0.04);
          col = mix(col, nuvem + col*0.25*(1.0-disco), cob * (1.0 - disco*0.55));
          col *= uBrilho;
          col = mix(col, uNeb, 1.0 - smoothstep(-0.02, 0.16, el));        // névoa no horizonte
          col += nvEspalhar(cameraPosition, d, nvMax, gl_FragCoord.xy);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), mat);
    m.frustumCulled = false; m.renderOrder = -10;
    return { obj: m, props: { brilho: (v) => (u.uBrilho.value = (s.brilho ?? 1) * v) } };
  },

  // Relevo + estrada: malha alinhada à estrada (fina perto e na pista, grossa longe). Detalhe no shader pelo mundo:
  // terra vermelha com pedrisco, sulcos mais escuros com poças (rugosidade baixa = reflexo do farol), capim seco nas bordas.
  est_terreno(ctx, s) {
    if (s.rota_x) R.X = s.rota_x; if (s.rota_y) R.Y = s.rota_y; if (s.meia) R.meia = s.meia;
    const ds = [];
    const faixa = (a, b, p) => { for (let x = a; x < b - 1e-6; x += p) ds.push(x); };
    faixa(0, 2.8, 0.05); faixa(2.8, 9, 0.14); faixa(9, 30, 0.6); faixa(30, 90, 2.5); faixa(90, 420, 10); ds.push(420);
    const D = [...ds.slice(1).map((v) => -v).reverse(), ...ds];
    const Z = []; { let z = s.z0 ?? 16; const z1 = s.z1 ?? -620; while (z > z1) { Z.push(z); z -= z > -14 ? 0.06 : 0.06 + 0.012 * (-z - 14); } Z.push(z1); }
    const nx = D.length, nz = Z.length, n = nx * nz;
    const pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), dd = new Float32Array(n);
    const capim = new THREE.Color(s.capim ?? '#2a321f'), seco = new THREE.Color(s.seco ?? '#4d4732'), c = new THREE.Color();
    for (let j = 0; j < nz; j++) {
      const z = Z[j], cx = xc(z);
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i, d = D[i], x = cx + d, y = alt(x, z);
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; dd[k] = d;
        c.copy(capim).lerp(seco, ss(0.45, 0.75, fbm(x * 0.05, z * 0.05, 21)) * 0.8);
        cor.set([c.r, c.g, c.b], k * 3);
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c2 = a + nx, d2 = c2 + 1;
      idx[q++] = a; idx[q++] = b; idx[q++] = c2; idx[q++] = b; idx[q++] = d2; idx[q++] = c2; // face para cima
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    geo.setAttribute('aD', new THREE.BufferAttribute(dd, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uPoca: { value: s.pocas ?? 0.6 }, uMeia: { value: R.meia },
        uTerra: { value: new THREE.Color(s.terra ?? '#6f4733') }, uTerra2: { value: new THREE.Color(s.terra2 ?? '#4e3527') } });
      sh.vertexShader = 'attribute float aD; varying float vD; varying vec3 tW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vD = aD; tW = (modelMatrix*vec4(position,1.0)).xyz;');
      sh.fragmentShader = 'varying float vD; varying vec3 tW; uniform float uPoca, uMeia; uniform vec3 uTerra, uTerra2;\n' + G2 + /* glsl */`
        float eAlt(vec2 p){ return eF(p*5.0)*0.55 + eN(p*28.0)*0.3 + eN(p*70.0)*0.15; }
        ` + sh.fragmentShader
        .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
          float bordaR = (eF(tW.xz*vec2(0.6, 0.35))-0.5)*0.7 + (eN(tW.xz*6.0)-0.5)*0.2;
          float vEst = 1.0 - smoothstep(uMeia - 0.3, uMeia + 0.1, abs(vD) + bordaR);
          float rq = (abs(vD) - 0.82)/0.24; float vRut = exp(-rq*rq) * vEst; // sem pow() de negativo (NaN)
          float meio = (1.0 - smoothstep(0.1, 0.32, abs(vD) + (eN(tW.xz*3.0)-0.5)*0.18)) * smoothstep(0.3, 0.55, eF(tW.xz*0.7 + 40.0));
          vec3 terra = mix(uTerra, uTerra2, eF(tW.xz*0.4 + 22.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, terra, vEst * (1.0 - meio*0.75));
          float n1 = eF(tW.xz*2.6), n2 = eF(tW.xz*0.35 + 9.0);
          float pedra = smoothstep(0.78, 0.86, eN(tW.xz*26.0)) * vEst;
          float poca = vRut * smoothstep(1.0 - uPoca*0.55, 1.0 - uPoca*0.45, eF(tW.xz*vec2(0.9, 0.22) + 3.0));
          diffuseColor.rgb *= mix(0.55, 1.3, n1) * mix(0.8, 1.15, n2);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.5 + 0.02, pedra*0.6);
          diffuseColor.rgb *= mix(1.0, 0.8, vRut);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*0.3, poca);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.75, vRut*0.6); roughnessFactor = mix(roughnessFactor, 0.05, poca);')
        .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
          { float e = 0.015; vec2 p = tW.xz; float h0 = eAlt(p);
            vec3 g = vec3(eAlt(p + vec2(e,0.0)) - h0, 0.0, eAlt(p + vec2(0.0,e)) - h0) / e;
            float forca = mix(0.006, 0.022, vEst) * (1.0 - poca) * (1.0 - smoothstep(25.0, 80.0, length(tW - cameraPosition)));
            normal = normalize(normal - (viewMatrix * vec4(g.x*forca, 0.0, g.z*forca, 0.0)).xyz); }`);
    };
    const m = sombra(new THREE.Mesh(geo, mat), false, true);
    return { obj: m, props: {} };
  },

  // Capim: tufos de 6 lâminas curvas em instâncias, com vento (função de t). Faixa do meio da estrada (baixo),
  // beiras/valas (alto, colonião) e campos (médio). Fica denso perto da câmera.
  est_capim(ctx, s) {
    const r = rng(s.seed ?? 7);
    const laminas = s.laminas ?? 6, segs = 4, P = [], C = [], N = [], I = [];
    for (let b = 0; b < laminas; b++) {
      const ang = r() * Math.PI * 2, inc = 0.15 + r() * 0.35, h = 0.55 + r() * 0.45, w = 0.012 + r() * 0.01;
      const ox = (r() - 0.5) * 0.12, oz = (r() - 0.5) * 0.12, dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx;
      const base = P.length / 3;
      for (let j = 0; j <= segs; j++) {
        const t = j / segs, y = t * h, cur = inc * t * t * h, ww = w * (1 - t * 0.92);
        for (const sgn of [-1, 1]) {
          P.push(ox + dx * cur + px * ww * sgn, y, oz + dz * cur + pz * ww * sgn);
          const l = 0.12 + 0.88 * Math.pow(t, 0.8); C.push(l, l, l);
          N.push(dx * 0.3, 1, dz * 0.3);
        }
      }
      for (let j = 0; j < segs; j++) { const a = base + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3).onUpload(() => {}));
    geo.setIndex(I); geo.normalizeNormals?.();
    { const nn = geo.attributes.normal; for (let i = 0; i < nn.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(nn, i).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } }
    const vento = (sh) => {
      sh.uniforms.nvT = NV.nvT; sh.uniforms.uVento = { value: s.vento ?? 1 };
      sh.vertexShader = 'uniform float nvT, uVento;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        { float hg = max(position.y, 0.0); vec2 b = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          float w = sin(nvT*1.1 + b.x*0.31 + b.y*0.17)*0.6 + sin(nvT*2.3 + b.x*1.3 - b.y*0.7)*0.25 + 0.35;
          transformed.x += w * 0.12 * uVento * hg*hg; transformed.z += w * 0.04 * uVento * hg*hg; }`);
    };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
    mat.onBeforeCompile = vento;
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dep.onBeforeCompile = vento;
    // pontos
    const pts = [];
    const z0 = s.z0 ?? 12, cores = [new THREE.Color(s.cor ?? '#4f5a34'), new THREE.Color(s.cor2 ?? '#7d7147'), new THREE.Color(s.cor3 ?? '#33402a')];
    const zona = (n, dmin, dmax, comp, hmin, hmax, lado = 0) => {
      for (let i = 0; i < n; i++) {
        const z = z0 - comp * Math.pow(r(), 1.7);
        const sg = lado || (r() < 0.5 ? -1 : 1), d = sg * (dmin + r() * (dmax - dmin));
        if (ondeEstrada(d) > 0.2 && Math.abs(d) > 0.2) continue;
        const x = xc(z) + d, falha = fbm(x * 0.25, z * 0.25, 31);
        if (falha < (s.falhas ?? 0.32)) continue;
        const beira = Math.abs(d) - R.meia + (fbm(z * 0.3, 1, 36) - 0.5) * 2.2;
        if (Math.abs(d) > 0.3 && r() > ss(-0.2, 1.6, beira)) continue;
        const tufo = (0.3 + 1.3 * fbm(x * 0.18, z * 0.18, 35)) * (Math.abs(d) < 0.3 ? 1 : 0.45 + 0.55 * ss(R.meia, R.meia + 3, Math.abs(d)));
        pts.push([x, alt(x, z), z, (hmin + (hmax - hmin) * r()) * tufo]);
      }
    };
    const k = s.densidade ?? 1;
    zona(Math.round(2200 * k), 0, 0.2, 45, 0.05, 0.16);                // meio da estrada
    zona(Math.round(26000 * k), R.meia + 0.1, R.meia + 6, 120, 0.35, 1.3); // beira e vala
    zona(Math.round(30000 * k), R.meia + 6, R.meia + 34, 110, 0.25, 0.8);  // campo
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    im.customDepthMaterial = dep;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), cc = new THREE.Color();
    pts.forEach(([x, y, z, h], i) => {
      E.set((r() - 0.5) * 0.15, r() * 6.283, (r() - 0.5) * 0.15); Q.setFromEuler(E);
      V.set(x, y - 0.02, z); S.set(0.8 + r() * 0.5, h, 0.8 + r() * 0.5); M.compose(V, Q, S); im.setMatrixAt(i, M);
      cc.copy(cores[0]).lerp(cores[1], ss(0.35, 0.8, fbm(x * 0.08, z * 0.08, 33))).lerp(cores[2], r() * 0.5); cc.multiplyScalar(0.8 + r() * 0.4);
      im.setColorAt(i, cc);
    });
    im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    return { obj: im, props: {}, tick: (t) => { NV.nvT.value = t; } };
  },

  // Árvores: 5 variantes (tronco, galhos, copa em bolhas deformadas) em instâncias; fileiras nos campos e
  // algumas na lombada para recortar o céu. Na neblina viram silhuetas em camadas.
  est_arvores(ctx, s) {
    const r = rng(s.seed ?? 12);
    const variante = (sd) => {
      const rr = rng(sd), partes = [], h = 5 + rr() * 5, cTronco = new THREE.Color('#2b241e'), cFolha = new THREE.Color('#1b2619');
      const pinta = (g, col, varia) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const k = 1 + (rr() - 0.5) * varia; a.set([col.r * k, col.g * k, col.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
      const galho = (p0, p1, r0, r1) => {
        const v = new THREE.Vector3().subVectors(p1, p0), L = v.length();
        const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1); g.translate(0, L / 2, 0);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate(p0.x, p0.y, p0.z);
        partes.push(pinta(g, cTronco, 0.2));
      };
      const topo = new THREE.Vector3((rr() - 0.5) * 0.8, h, (rr() - 0.5) * 0.8);
      galho(new THREE.Vector3(0, -0.3, 0), topo, 0.24, 0.07);
      const pontas = [topo];
      for (let i = 0; i < 9; i++) {
        const y = h * (0.3 + rr() * 0.6), a = rr() * 6.283, L = 1.2 + rr() * 2.6;
        const p0 = new THREE.Vector3(topo.x * y / h, y, topo.z * y / h), p1 = p0.clone().add(new THREE.Vector3(Math.cos(a) * L, L * (0.35 + rr() * 0.5), Math.sin(a) * L));
        galho(p0, p1, 0.09, 0.03); pontas.push(p1);
      }
      for (const p of pontas) for (let i = 0; i < 30; i++) {
        const rad = 0.16 + rr() * 0.34, g = new THREE.IcosahedronGeometry(rad, 0), pa = g.attributes.position, o = rr() * 50;
        for (let k = 0; k < pa.count; k++) { const x = pa.getX(k), y = pa.getY(k), z = pa.getZ(k), f = 1 + (fbm(x * 3.2 + o, y * 3.2 + z * 2.1, 3) - 0.5) * 1.1; pa.setXYZ(k, x * f, y * f * 0.75, z * f); }
        { const a = rr() * 6.283, rr2 = Math.sqrt(rr()) * 1.7; g.translate(p.x + Math.cos(a) * rr2, p.y + (rr() - 0.45) * 1.3 * (1.2 - rr2 / 1.7), p.z + Math.sin(a) * rr2); } g.computeVertexNormals();
        partes.push(pinta(g, cFolha, 0.5));
      }
      return mergeGeometries(partes);
    };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const grupo = new THREE.Group(), V = 5, lista = Array.from({ length: V }, () => []);
    const por = (x, z, e) => lista[Math.floor(r() * V)].push([x, alt(x, z) - 0.2, z, e]);
    for (let i = 0; i < (s.n ?? 320); i++) {
      const z = -25 - Math.pow(r(), 0.9) * 420, sg = r() < 0.5 ? -1 : 1, d = sg * (28 + Math.pow(r(), 1.3) * 110);
      const x = xc(z) + d; if (fbm(x * 0.02, z * 0.02, 41) < 0.42) continue; // bosques, não tapete
      por(x, z, 0.8 + r() * 0.6);
    }
    for (const [d, z, e] of s.destaque ?? [[-14, -150, 1.3], [-19, -158, 1.0], [16, -176, 1.1], [-24, -62, 1.0], [26, -104, 1.0]]) por(xc(z) + d, z, e);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
    lista.forEach((L, v) => {
      if (!L.length) return;
      const im = new THREE.InstancedMesh(variante((s.seed ?? 12) * 10 + v), mat, L.length);
      L.forEach(([x, y, z, e], i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.283); P.set(x, y, z); S.set(e, e * (0.85 + r() * 0.3), e); M.compose(P, Q, S); im.setMatrixAt(i, M); });
      im.castShadow = true; im.receiveShadow = true; grupo.add(im);
    });
    return { obj: grupo, props: {} };
  },

  // Postes de madeira com travessa, isoladores e 3 fios em catenária, do lado direito, sobem a lombada.
  est_postes(ctx, s) {
    const r = rng(s.seed ?? 3), partes = [], fios = [], d = s.lado ?? 6.2, passo = s.passo ?? 38;
    const madeira = new THREE.MeshStandardMaterial({ color: '#3a3128', roughness: 0.85 });
    const fioM = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.5, metalness: 0.4 });
    const topos = [];
    for (let z = s.z0 ?? 6; z > (s.z1 ?? -430); z -= passo * (0.92 + r() * 0.16)) {
      const x = xc(z) + d + (r() - 0.5) * 0.6, y = alt(x, z), h = 8 + r() * 0.8, inc = (r() - 0.5) * 0.06;
      const g = new THREE.CylinderGeometry(0.1, 0.15, h, 7); g.translate(0, h / 2 - 0.6, 0);
      const t = new THREE.BoxGeometry(1.9, 0.11, 0.12); t.translate(0, h - 1.0, 0);
      const pos = [];
      for (const ox of [-0.8, 0, 0.8]) { const iso = new THREE.CylinderGeometry(0.035, 0.05, 0.16, 6); iso.translate(ox, h - 0.85 + (ox === 0 ? 0.25 : 0), 0); partes.push({ g: iso, x, y, z, inc }); pos.push([ox, h - 0.77 + (ox === 0 ? 0.25 : 0)]); }
      partes.push({ g, x, y, z, inc }, { g: t, x, y, z, inc });
      const ang = Math.atan2(xc(z - 1) - xc(z), -1);
      topos.push(pos.map(([ox, oy]) => new THREE.Vector3(x + Math.cos(ang) * ox, y + oy - 0.6, z - Math.sin(ang) * ox)));
    }
    const geos = partes.map(({ g, x, y, z, inc }) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.rotateZ(inc); g.rotateY(Math.atan2(xc(z - 1) - xc(z), -1) - Math.PI); g.translate(x, y, z); return g; });
    for (let i = 0; i < topos.length - 1; i++) for (let k = 0; k < 3; k++) {
      const a = topos[i][k], b = topos[i + 1][k], pts = [], seg = 16, flecha = 0.55 + r() * 0.2;
      for (let j = 0; j <= seg; j++) { const t = j / seg; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -flecha * 4 * t * (1 - t), 0))); }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, s.fio ?? 0.014, 3, false); tg.deleteAttribute('uv'); fios.push(tg.toNonIndexed());
    }
    const grupo = new THREE.Group();
    grupo.add(sombra(new THREE.Mesh(mergeGeometries(geos), madeira)), sombra(new THREE.Mesh(mergeGeometries(fios), fioM), false, false));
    return { obj: grupo, props: {} };
  },

  // Cerca de arame farpado do lado esquerdo: mourões tortos e 4 fios caídos entre eles.
  est_cerca(ctx, s) {
    const r = rng(s.seed ?? 5), d = s.lado ?? -4.6, passo = s.passo ?? 2.7, mour = [], fios = [];
    const topos = [];
    for (let z = s.z0 ?? 14; z > (s.z1 ?? -140); z -= passo * (0.9 + r() * 0.2)) {
      const x = xc(z) + d + (r() - 0.5) * 0.25, y = alt(x, z), h = 1.25 + r() * 0.2, ix = (r() - 0.5) * 0.12, iz = (r() - 0.5) * 0.1;
      const g = new THREE.CylinderGeometry(0.045, 0.06, h + 0.4, 6).toNonIndexed(); g.deleteAttribute('uv'); g.translate(0, (h + 0.4) / 2 - 0.4, 0); g.rotateX(iz); g.rotateZ(ix); g.translate(x, y, z); mour.push(g);
      topos.push([0.3, 0.6, 0.9, 1.18].map((hy) => new THREE.Vector3(x - Math.sin(ix) * hy, y + hy * Math.cos(ix), z + Math.sin(iz) * hy)));
    }
    for (let i = 0; i < topos.length - 1; i++) for (let k = 0; k < 4; k++) {
      if (r() < 0.04) continue; // fio arrebentado
      const a = topos[i][k], b = topos[i + 1][k], pts = [];
      for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -0.06 * 4 * t * (1 - t), 0))); }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.005, 3, false); tg.deleteAttribute('uv'); fios.push(tg.toNonIndexed());
    }
    const g = new THREE.Group();
    g.add(sombra(new THREE.Mesh(mergeGeometries(mour), new THREE.MeshStandardMaterial({ color: '#3b3229', roughness: 0.9 }))));
    g.add(new THREE.Mesh(mergeGeometries(fios), new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.4, metalness: 0.6 })));
    return { obj: g, props: {} };
  },

  // Caminhonete escura; quase só os faróis importam. props: caminho (0..1 de z0 a z1 pela estrada), farol (0..1),
  // alto (0 = baixo, 1 = farol alto mirando a câmera), salto (troca instantânea para z_salto quando > 0.5).
  est_carro(ctx, s) {
    const g = new THREE.Group(), corpo = new THREE.Group(); g.add(corpo);
    const tinta = new THREE.MeshStandardMaterial({ color: s.cor ?? '#17191c', roughness: 0.38, metalness: 0.55 });
    const preto = new THREE.MeshStandardMaterial({ color: '#070707', roughness: 0.8 });
    const box = (w, h, d, x, y, z, m = tinta, raio = 0.08) => { const b = sombra(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, raio), m)); b.position.set(x, y, z); corpo.add(b); return b; };
    box(1.86, 0.62, 5.1, 0, 0.78, 0);            // chassi
    box(1.8, 0.72, 2.2, 0, 1.42, 0.55, tinta, 0.12); // cabine
    box(1.7, 0.5, 1.95, 0, 1.47, 0.62, new THREE.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.08, metalness: 0.9 }), 0.1); // vidros
    box(1.9, 0.08, 1.8, 0, 1.13, -1.6, preto, 0.02); // borda da caçamba
    for (const [x, z] of [[-0.86, 1.6], [0.86, 1.6], [-0.86, -1.55], [0.86, -1.55]]) {
      const w = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18), preto)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.38, z); corpo.add(w);
    }
    const quente = new THREE.Color(s.cor_farol ?? '#ffe6bf');
    const lente = new THREE.MeshBasicMaterial({ color: quente.clone() });
    const glareTex = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d');
      const rg = q.createRadialGradient(256, 128, 0, 256, 128, 128); rg.addColorStop(0, 'rgba(255,250,240,1)'); rg.addColorStop(0.05, 'rgba(255,235,200,0.7)'); rg.addColorStop(0.22, 'rgba(255,200,150,0.12)'); rg.addColorStop(0.6, 'rgba(0,0,0,0)');
      q.fillStyle = rg; q.fillRect(0, 0, 512, 256);
      const lg = q.createLinearGradient(0, 0, 512, 0); lg.addColorStop(0, 'rgba(90,140,255,0)'); lg.addColorStop(0.5, 'rgba(170,200,255,0.55)'); lg.addColorStop(1, 'rgba(90,140,255,0)');
      q.fillStyle = lg; for (let k = 0; k < 14; k++) { q.globalAlpha = 0.5 * Math.exp(-k * k / 12); q.fillRect(0, 127 - k, 512, 1); q.fillRect(0, 128 + k, 512, 1); } q.globalAlpha = 1;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const farois = [], I = (s.intensidade ?? 1800) * ctx.multLuz;
    for (const sx of [-1, 1]) {
      const p = new THREE.Vector3(sx * 0.66, 0.92, 2.52);
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), lente); l.position.copy(p).add(new THREE.Vector3(0, 0, 0.01)); corpo.add(l);
      const L = new THREE.SpotLight(quente, I, s.alcance ?? 180, THREE.MathUtils.degToRad(s.angulo ?? 18), 0.55, 2);
      L.position.copy(p); L.userData.volume = true; L.userData.volume_mult = s.volume_mult ?? 1;
      L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.0006; L.shadow.normalBias = 0.03; L.shadow.camera.near = 0.3; L.shadow.camera.far = 120;
      corpo.add(L); corpo.add(L.target);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: false }));
      sp.position.copy(p).add(new THREE.Vector3(0, 0, 0.08)); sp.renderOrder = 20; corpo.add(sp);
      farois.push({ L, sp, sx });
    }
    const z0 = s.z0 ?? -300, z1 = s.z1 ?? -70, faixa = s.faixa ?? 0.35;
    let u = 0, farol = s.farol ?? 1, alto = 0, salto = 0, piscaF = 0;
    const colocar = (z) => {
      const x = xc(z) + faixa, y = alt(x, z), zn = z + 1.5, yn = alt(xc(zn) + faixa, zn);
      g.position.set(x, y, z); g.lookAt(xc(zn) + faixa, y + (yn - y), zn);
    };
    const cam = new THREE.Vector3(), P = new THREE.Vector3();
    return {
      obj: g, luz: farois[0].L,
      props: { caminho: (v) => (u = v), farol: (v) => (farol = v), alto: (v) => (alto = v), salto: (v) => (salto = v), pisca: (v) => (piscaF = v) },
      tick: (t) => {
        const z = salto > 0.5 ? (s.z_salto ?? -22) : z0 + (z1 - z0) * u;
        colocar(z);
        const f = farol * (piscaF > 0 ? (Math.sin(t * 53) * Math.sin(t * 17.3) > 0.1 ? 1 : 0.15) : 1);
        for (const { L, sp, sx } of farois) {
          L.intensity = I * f * (1 + alto * 0.5); L.userData.volume_mult = (s.volume_mult ?? 1) * (1 - 0.65 * alto);
          L.target.position.set(sx * 0.4, 0.92 - 2.6 * (1 - alto) + 0.2 * alto, 2.52 + 30);
          L.angle = THREE.MathUtils.degToRad((s.angulo ?? 18) * (1 - 0.25 * alto));
          lente.color.copy(quente).multiplyScalar(0.3 + 14 * f * (1 + alto));
          sp.material.opacity = Math.min(1, f * (0.8 + alto * 0.4));
        }
      },
      tickCamera: () => {
        ctx.camera.getWorldPosition(cam);
        for (const { sp } of farois) {
          sp.getWorldPosition(P); const dist = P.distanceTo(cam);
          const k = (s.glare ?? 0.035) * (1 + alto * 1.4) * Math.max(0.35, Math.min(1.6, 40 / dist));
          sp.scale.set(k * 2, k, 1);
        }
      },
    };
  },

  // Tela preta presa à câmera (corte para o preto no fim). props: opacidade.
  est_preto(ctx, s) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: s.opacidade ?? 0, depthTest: false, depthWrite: false, fog: false }));
    m.renderOrder = 999; m.position.set(0, 0, -0.3); m.frustumCulled = false;
    return { obj: m, props: { opacidade: (v) => (m.material.opacity = v) } };
  },
};
