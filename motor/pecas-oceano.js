// Oceano com reflexo e céu noturno (Claude secundário, 06/12/2026, BREU-034 tomadas longas).
// mar_water: objeto Water do three.js (examples/jsm/objects/Water.js, MIT, mesma versão do motor) com o mapa de normais
// gerado aqui em código (soma de senos com frequências inteiras = textura que repete sem emenda): nada de textura de terceiros.
// ceu_noite: domo com degradê por vértice e brilho de lua/sol de cor escolhida (o ceu_entardecer tem o brilho âmbar fixo).
// Tudo é função de t: render quadro a quadro determinístico.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { rng } from './util.js';
import { ativarOndasAcerola, gradeAcerola } from './agua-acerola.js';

const cache = {};
function texNormais(seed = 5) {
  const k = 'n' + seed; if (cache[k]) return cache[k];
  const S = 256, r = rng(seed), ondas = [];
  for (let i = 0; i < 18; i++) { // frequências inteiras → periódica em [0,1)
    const fx = Math.round((r() - 0.5) * 14) || 1, fy = Math.round((r() - 0.5) * 14) || 1;
    ondas.push({ fx, fy, a: 1 / Math.hypot(fx, fy), f: r() * Math.PI * 2 });
  }
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0; for (const o of ondas) v += o.a * Math.sin(2 * Math.PI * (o.fx * x + o.fy * y) / S + o.f);
    h[y * S + x] = v;
  }
  const cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d');
  const img = c.createImageData(S, S), forca = 2.2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const H = (xx, yy) => h[((yy + S) % S) * S + ((xx + S) % S)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * forca, dy = (H(x, y + 1) - H(x, y - 1)) * forca;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize(), i = (y * S + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return (cache[k] = t);
}

// mar_water · s.tamanho (m, 800), s.cor_agua, s.cor_sol, s.sol [x,y,z] (direção do brilho; use a mesma da luz principal),
// s.distorcao (reflexo ondulado, 3.5), s.escala (tamanho das ondas no mapa, 1 = padrão), s.velocidade (0.5), s.alpha (1),
// s.textura (resolução do espelho, 512). props: tempo (opcional, sobrepõe t).
function marWater(ctx, s) {
  const tam = s.tamanho ?? 800;
  const acerola = s.ondas === 'acerola';
  const alturaOndas = s.ondas_altura ?? 1.2;
  const geo = new THREE.PlaneGeometry(tam, tam);
  const nrm = texNormais(s.seed ?? 5);
  const w = new Water(geo, {
    textureWidth: s.textura ?? 512, textureHeight: s.textura ?? 512, waterNormals: nrm,
    sunDirection: new THREE.Vector3(...(s.sol ?? [-0.6, 0.2, -0.8])).normalize(),
    sunColor: new THREE.Color(s.cor_sol ?? '#9fb2cc').getHex(), waterColor: new THREE.Color(s.cor_agua ?? '#0b1418').getHex(),
    distortionScale: s.distorcao ?? 3.5, fog: !!ctx.scene.fog, alpha: s.alpha ?? 1,
  });
  w.rotation.x = -Math.PI / 2;
  if (acerola) {
    geo.dispose();
    w.geometry = gradeAcerola(tam, alturaOndas);
    ativarOndasAcerola(w, s, tam, alturaOndas);
  }
  w.material.uniforms.size.value = s.escala ?? 1;
  let forcado = null;
  return {
    obj: w,
    props: { tempo: (v) => { forcado = v; }, distorcao: (v) => { w.material.uniforms.distortionScale.value = v; } }, // distorcao animável (06/12, T2)
    tick(t) { w.material.uniforms.time.value = forcado ?? t * (s.velocidade ?? 0.5); },
  };
}

// ceu_noite · s.topo, s.meio, s.horizonte, s.sol [x,y,z], s.cor_sol, s.brilho (0.6), s.halo (expoente, 40), s.raio (400)
function ceuNoite(_ctx, s) {
  const geo = new THREE.SphereGeometry(s.raio ?? 400, 48, 24);
  const cores = [], pos = geo.attributes.position;
  const topo = new THREE.Color(s.topo ?? '#05080d'), meio = new THREE.Color(s.meio ?? '#121b27'), hz = new THREE.Color(s.horizonte ?? '#3a4a5c');
  const solDir = new THREE.Vector3(...(s.sol ?? [-0.6, 0.2, -0.8])).normalize(), corSol = new THREE.Color(s.cor_sol ?? '#c8d4e4');
  const halo = s.halo ?? 40, brilho = s.brilho ?? 0.6;
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize(), h = Math.max(0, v.y);
    const c = h < 0.1 ? hz.clone().lerp(meio, h / 0.1) : meio.clone().lerp(topo, Math.min(1, (h - 0.1) / 0.55));
    const d = Math.max(0, v.dot(solDir));
    c.lerp(corSol, Math.min(1, Math.pow(d, halo) * brilho + Math.pow(d, 6) * brilho * 0.25));
    if (v.y < 0) c.copy(hz).multiplyScalar(0.6);
    cores.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  o.renderOrder = -10;
  return { obj: o, props: { visivel: (v) => { o.visible = v > 0.5; } } };
}

// sob_superficie · a face de baixo do mar, para câmera submersa (o Water só desenha a face de cima). Plano virado para
// baixo com manchas de luz que correm (soma de senos, sem textura), mais claras perto de s.sol (janela de luz).
// s.y (-0.03), s.tamanho (800), s.cor ('#0c2228'), s.cor_luz ('#5f8a94'), s.escala (0.35), s.velocidade (0.3),
// s.forca (0.6), s.sol [x,z] (centro da janela de luz, em metros), s.raio_sol (40), s.luzes [[x,z],...] (até 6 luzes acima
// d'água vistas através da superfície, ex.: navios), s.cor_luzes, s.raio_luzes (m, 2.5). props: forca, opacidade, luzes (0..1).
function sobSuperficie(_ctx, s) {
  const tam = s.tamanho ?? 800;
  const u = {
    tempo: { value: 0 }, forca: { value: s.forca ?? 0.6 }, opac: { value: s.opacidade ?? 1 },
    cor: { value: new THREE.Color(s.cor ?? '#0c2228') }, corLuz: { value: new THREE.Color(s.cor_luz ?? '#5f8a94') },
    escala: { value: s.escala ?? 0.35 }, nl: { value: Math.min(6, (s.luzes ?? []).length) }, luzesI: { value: s.luzes_intensidade ?? 0 },
    lz: { value: Array.from({ length: 6 }, (_, i) => new THREE.Vector2(...((s.luzes ?? [])[i] ?? [0, 0]))) },
    corLz: { value: new THREE.Color(s.cor_luzes ?? '#e6d6a6') }, raioLz: { value: s.raio_luzes ?? 2.5 }, sol: { value: new THREE.Vector2(...(s.sol ?? [0, 0])) }, raioSol: { value: s.raio_sol ?? 40 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, u]), fog: true, side: THREE.BackSide, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vXZ;
      #include <fog_pars_vertex>
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float tempo, forca, opac, escala, raioSol, luzesI, raioLz; uniform int nl; uniform vec2 lz[6]; uniform vec3 cor, corLuz, corLz; uniform vec2 sol; varying vec2 vXZ;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vXZ * escala; float t = tempo;
        float a = sin(p.x * 1.7 + t * 1.1 + sin(p.y * 1.3 - t * 0.7) * 1.6);
        float b = sin(p.y * 2.1 - t * 0.9 + sin(p.x * 1.1 + t * 0.6) * 1.4);
        float c = pow(clamp(1.0 - abs(a + b) * 0.5, 0.0, 1.0), 6.0);
        float jan = exp(-pow(length(vXZ - sol) / raioSol, 2.0));
        vec3 col = mix(cor, corLuz, c * forca * (0.35 + 0.65 * jan) + jan * 0.35 * forca);
        float g = 0.0;
        for (int i = 0; i < 6; i++) { if (i >= nl) break; float d = length(vXZ - lz[i]) / raioLz; g += exp(-d * d) * (0.85 + 0.15 * sin(t * 7.0 + float(i) * 2.3)) + exp(-d * 0.6) * 0.12; }
        col += corLz * g * luzesI;
        gl_FragColor = vec4(col, opac);
        #include <fog_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), mat);
  o.rotation.x = -Math.PI / 2; o.position.y = s.y ?? -0.03;
  return {
    obj: o,
    props: { forca: (v) => { mat.uniforms.forca.value = v; }, opacidade: (v) => { mat.uniforms.opac.value = v; }, luzes: (v) => { mat.uniforms.luzesI.value = v; } },
    tick(t) { mat.uniforms.tempo.value = t * (s.velocidade ?? 0.3); },
  };
}

// luzes_pontos · pontos de luz soltos (vigia acesa, lanternas na água, luzes de navio vistas de baixo d'água).
// s.pontos [[x,y,z],...], s.cor ('#ffb060'), s.tamanho (0.4 m), s.pisca (0..1, tremor de chama), s.boia (m, sobe e desce
// com a onda), s.neblina (true: some com a névoa; false: atravessa, bom para luz vista de baixo d'água), s.opacidade (1).
// props: opacidade. Mistura aditiva: o bloom faz o halo.
function luzesPontos(_ctx, s) {
  const pts = s.pontos ?? [[0, 0, 0]], n = pts.length, r = rng(s.seed ?? 3);
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), fase = pts.map(() => r() * 6.28);
  pts.forEach((p, i) => pos.set(p, i * 3));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (!cache.disco) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); cache.disco = new THREE.CanvasTexture(cv);
  }
  const base = s.opacidade ?? 1;
  const mat = new THREE.PointsMaterial({ map: cache.disco, color: new THREE.Color(s.cor ?? '#ffb060'), size: s.tamanho ?? 0.4,
    sizeAttenuation: true, transparent: true, opacity: base, depthWrite: false, blending: THREE.AdditiveBlending, fog: s.neblina ?? true });
  const o = new THREE.Points(geo, mat);
  let op = base;
  return {
    obj: o,
    props: { opacidade: (v) => { op = v; } },
    tick(t) {
      const pisca = s.pisca ?? 0, boia = s.boia ?? 0;
      mat.opacity = op * (1 - pisca * 0.5 * (0.5 + 0.5 * Math.sin(t * 13 + Math.sin(t * 5.3) * 2)));
      if (boia) { for (let i = 0; i < n; i++) pos[i * 3 + 1] = pts[i][1] + Math.sin(t * 0.9 + fase[i]) * boia; geo.attributes.position.needsUpdate = true; }
      o.visible = op > 0.002;
    },
  };
}

// ---------- ruído 2D (valor, suave) para relevo de ilha ----------
function hash2(x, y, seed) { let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function ruido2(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm2(x, y, seed, oit = 5) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oit; i++) { s += a * ruido2(x * f, y * f, seed + i * 17); n += a; a *= 0.5; f *= 2.03; } return s / n; }

// ilhas_sibuyan · ilhas em relevo vistas do alto (BREU-034 T3, Claude secundário 06/12). Cada ilha = malha de altura com borda
// recortada por ruído (costa irregular), cristas (ruído "ridged") e cor por altura/inclinação: areia na costa, mata cinza-esverdeada,
// rocha nas encostas, topo mais escuro. Em volta, um anel translúcido de água rasa (recife) que some para o fundo.
// s.ilhas [{pos:[x,z], raio, altura, alongar (1), giro (graus), seed, recorte (0.35)}], s.res (malha, 120), s.raso (largura do
// anel raso em fração do raio, 0.18), cores: s.cor_areia, s.cor_mata, s.cor_mata2, s.cor_rocha, s.cor_raso. props: opacidade.
function ilhasSibuyan(_ctx, s) {
  const g = new THREE.Group(), C = (k, d) => new THREE.Color(s[k] ?? d);
  const areia = C('cor_areia', '#9a9480'), mata = C('cor_mata', '#3d4a3a'), mata2 = C('cor_mata2', '#2c3a30'), rocha = C('cor_rocha', '#5d5c56'), topo = C('cor_topo', '#262b28'), raso = C('cor_raso', '#5f8582');
  const matT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: false });
  const matR = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: true });
  const mats = [matT, matR];
  for (const [n, il] of (s.ilhas ?? [{ pos: [0, 0], raio: 60, altura: 18 }]).entries()) {
    const R = il.raio ?? 60, H = il.altura ?? 18, al = il.alongar ?? 1, sd = il.seed ?? (n * 31 + 7), rec = il.recorte ?? 0.35, res = s.res ?? 120;
    const ext = 1 + (s.raso ?? 0.18) + rec;
    const geo = new THREE.PlaneGeometry(R * 2 * ext * al, R * 2 * ext, res, res); geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, alt = new Float32Array(P.count), cores = [], coresR = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) / al, z = P.getZ(i), ang = Math.atan2(z, x);
      const borda = R * (1 + rec * ((fbm2(Math.cos(ang) * 1.4 + 5, Math.sin(ang) * 1.4 + 5, sd, 3) - 0.5) * 1.8 + (fbm2(x / R * 3 + 9, z / R * 3 + 9, sd + 5, 4) - 0.5) * 1.2));
      const d = Math.hypot(x, z) / borda; // 1 = linha da costa
      const crista = 1 - Math.abs(fbm2(x / R * 2.2, z / R * 2.2, sd + 3, 5) * 2 - 1);
      const forma = Math.pow(Math.max(0, 1 - d * d), 1.1);
      alt[i] = H * (forma * (0.55 + 0.75 * crista * crista) + fbm2(x / R * 7, z / R * 7, sd + 9, 3) * 0.08 * forma) - H * 0.06 + (d < 1 ? H * 0.06 * Math.min(1, (1 - d) * 8) : -Math.min(H * 0.4, (d - 1) * H * 2.5));
      P.setY(i, Math.max(alt[i], -3));
    }
    geo.computeVertexNormals();
    const N = geo.attributes.normal, c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const h = alt[i] / H, inc = 1 - N.getY(i), m = fbm2(P.getX(i) * 0.08, P.getZ(i) * 0.08, sd + 21, 3);
      if (h < 0.035) c.copy(areia); else c.copy(mata).lerp(mata2, m);
      if (h >= 0.035 && h < 0.07) c.lerp(areia, (0.07 - h) / 0.035 * 0.6);
      c.lerp(rocha, Math.min(1, Math.max(0, (inc - 0.28) * 2.2)));
      c.lerp(topo, Math.min(1, Math.max(0, (h - 0.62) * 2.2)));
      cores.push(c.r, c.g, c.b);
      const a = alt[i] >= 0.05 ? 0 : Math.max(0, 1 + alt[i] / (H * 0.35)); // raso: some com a profundidade
      coresR.push(raso.r, raso.g, raso.b, Math.pow(a, 1.6) * 0.75);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    const ilha = new THREE.Mesh(geo, matT); ilha.receiveShadow = true; ilha.castShadow = true;
    const gR = new THREE.PlaneGeometry(R * 2 * ext * al, R * 2 * ext, res, res); gR.rotateX(-Math.PI / 2);
    gR.setAttribute('color', new THREE.Float32BufferAttribute(coresR, 4));
    const anel = new THREE.Mesh(gR, matR); anel.position.y = 0.04; anel.renderOrder = 1;
    const gi = new THREE.Group(); gi.add(ilha, anel); gi.position.set(il.pos?.[0] ?? 0, 0, il.pos?.[1] ?? 0); gi.rotation.y = THREE.MathUtils.degToRad(il.giro ?? 0);
    g.add(gi);
  }
  return { obj: g, props: { opacidade: (v) => { matT.transparent = v < 1; matT.opacity = v; matR.opacity = v; } } };
}

// nuvens_camada · camada de nuvens baixas (cúmulos) para vista aérea: cada nuvem = grupo de sprites macios voltados para a
// câmera (não estouram ao sair do quadro, ao contrário de pontos), base reta e mais escura, topo claro, deriva com o vento.
// s.n (nuvens, 24), s.area [x,z] (meia-largura, [400,400]), s.centro [x,y,z], s.tamanho (m, 40), s.altura (espessura, 14),
// s.cor (topo), s.cor_base, s.opacidade (0.85), s.vento [vx,vz] (m/s), s.livre [[x,z,raio],...] (círculos sem nuvem, ex.:
// sobre a formação), s.sprites (por nuvem, 16), s.achatar (largura/altura do sprite, 1), s.seed. props: opacidade.
// Cuidado: o mar_water reflete as nuvens; com a câmera abaixo da camada vira um padrão de manchas → apagar ao descer.
function texNuvem() {
  if (cache.nuvem) return cache.nuvem;
  const S = 128, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d'), r = rng(41);
  for (let i = 0; i < 30; i++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.9) * S * 0.22, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rr = S * (0.1 + r() * 0.17);
    const gr = c.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(255,255,255,${0.3 + r() * 0.35})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, S, S);
  }
  c.globalCompositeOperation = 'destination-in';
  const m = c.createRadialGradient(S / 2, S / 2, S * 0.16, S / 2, S / 2, S / 2); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = m; c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (cache.nuvem = t);
}
function nuvensCamada(_ctx, s) {
  const g = new THREE.Group(), r = rng(s.seed ?? 13), tex = texNuvem();
  const [ax, az] = s.area ?? [400, 400], [cx, cy, cz] = s.centro ?? [0, 120, 0], T = s.tamanho ?? 40, E = s.altura ?? 14;
  const cTopo = new THREE.Color(s.cor ?? '#d9dcdc'), cBase = new THREE.Color(s.cor_base ?? '#7d8488'), base = s.opacidade ?? 0.85;
  const mats = [], livres = s.livre ?? [];
  let feitas = 0, tentativas = 0;
  while (feitas < (s.n ?? 24) && tentativas++ < 500) {
    const x = cx + (r() * 2 - 1) * ax, z = cz + (r() * 2 - 1) * az;
    if (livres.some(([lx, lz, lr]) => Math.hypot(x - lx, z - lz) < lr)) continue;
    feitas++;
    const nuvem = new THREE.Group(), k = 0.6 + r() * 0.8, nb = (s.sprites ?? 16) + Math.floor(r() * 8);
    for (let j = 0; j < nb; j++) {
      const a = r() * 6.283, d = Math.pow(r(), 0.7) * T * k * 0.9, y = Math.pow(r(), 1.4) * E * k;
      const mat = new THREE.SpriteMaterial({ map: tex, color: cBase.clone().lerp(cTopo, Math.min(1, 0.25 + y / (E * k) * 0.9)), transparent: true, depthWrite: false, opacity: base, fog: true, rotation: r() * 6.283 });
      mats.push(mat);
      const sp = new THREE.Sprite(mat), tam = T * k * (0.55 + r() * 0.6) * (1 - 0.35 * y / (E * k + 1e-3));
      sp.scale.set(tam * (s.achatar ?? 1), tam * 0.7, 1); sp.position.set(Math.cos(a) * d * 1.3, y + tam * 0.18, Math.sin(a) * d);
      nuvem.add(sp);
    }
    nuvem.position.set(x, cy + (r() - 0.5) * E * 0.5, z); g.add(nuvem);
  }
  const v = s.vento ?? [1.5, 0.4];
  let op = base;
  return {
    obj: g, props: { opacidade: (x) => { op = x; } },
    tick(t) { g.position.set(v[0] * t, 0, v[1] * t); for (const m of mats) m.opacity = op; g.visible = op > 0.002; },
  };
}

export const PECAS_OCEANO = { mar_water: marWater, ceu_noite: ceuNoite, sob_superficie: sobSuperficie, luzes_pontos: luzesPontos, ilhas_sibuyan: ilhasSibuyan, nuvens_camada: nuvensCamada };
