// Partículas e tecidos genéricos (Claude, 03/12/2026, BREU-034): fumaça e coluna de água em partículas macias
// (técnica do exemplo webgl_points_sprites do three.js, MIT), rastro de espuma que acompanha o mar e cortina de fibra.
// Tudo é função de t (sem acumular estado): o render quadro a quadro continua determinístico.
import * as THREE from 'three';
import { rng, clamp } from './util.js';

// ---------- texturas procedurais (cache por módulo) ----------
const cacheTex = {};
function texPuff() { // nuvem macia: várias bolhas sobrepostas, borda irregular
  if (cacheTex.puff) return cacheTex.puff;
  const S = 128, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d');
  const r = rng(11);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.8) * S * 0.24, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d;
    const rr = S * (0.12 + r() * 0.16), v = 200 + Math.floor(r() * 55);
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, `rgba(${v},${v},${v},${0.35 + r() * 0.3})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    c.fillStyle = g; c.fillRect(0, 0, S, S);
  }
  // corte radial para não aparecer o quadrado do ponto
  c.globalCompositeOperation = 'destination-in';
  const m = c.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S / 2);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = m; c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (cacheTex.puff = t);
}
function texGota() { // borrifo: ponto pequeno e mais duro
  if (cacheTex.gota) return cacheTex.gota;
  const S = 32, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (cacheTex.gota = t);
}

// ---------- nuvem de pontos com tamanho em metros, alfa, cor e giro por ponto ----------
function nuvem(ctx, n, tex, { aditivo = false, neblina = true } = {}) {
  const geo = new THREE.BufferGeometry();
  const at = { position: [n, 3], tam: [n, 1], alfa: [n, 1], cor: [n, 3], giro: [n, 1] }, buf = {};
  for (const [k, [q, d]] of Object.entries(at)) { buf[k] = new Float32Array(q * d); geo.setAttribute(k, new THREE.BufferAttribute(buf[k], d)); }
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { mapa: { value: tex }, altura: { value: ctx.H } }]),
    fog: neblina, transparent: true, depthWrite: false, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute float tam, alfa, giro; attribute vec3 cor; uniform float altura;
      varying float vAlfa, vGiro; varying vec3 vCor;
      #include <fog_pars_vertex>
      void main(){ vec4 mvPosition = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = tam * projectionMatrix[1][1] * altura * 0.5 / max(0.1, -mvPosition.z);
        vAlfa = alfa; vGiro = giro; vCor = cor;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D mapa; varying float vAlfa, vGiro; varying vec3 vCor;
      #include <fog_pars_fragment>
      void main(){ vec2 p = gl_PointCoord - 0.5; float c = cos(vGiro), s = sin(vGiro);
        p = mat2(c,-s,s,c) * p + 0.5; vec4 tx = texture2D(mapa, p);
        gl_FragColor = vec4(vCor * tx.rgb, tx.a * vAlfa); if (gl_FragColor.a < 0.004) discard;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  const sujo = () => { for (const k of Object.keys(at)) geo.attributes[k].needsUpdate = true; };
  return { pts, buf, sujo };
}
const linear = (hex) => new THREE.Color(hex); // ColorManagement já converte para linear

// ---------- fumaça_particulas ----------
// s: n, altura, vento [x,z] (deslocamento por metro subido), velocidade (ciclos/s), tamanho (m na saída), espalha (crescimento),
// cor (base), cor_topo, opacidade, raio (fonte), fogo (cor do brilho na base, opcional), seed, aditivo (brilho somado), neblina (false = não some na névoa).
function fumaca(ctx, s) {
  const n = s.n ?? 140, { pts, buf, sujo } = nuvem(ctx, n, texPuff(), { aditivo: !!s.aditivo, neblina: s.neblina !== false });
  const r = rng(s.seed ?? 3), it = [];
  for (let i = 0; i < n; i++) it.push({ f: r(), a: r() * 6.283, d: Math.sqrt(r()) * (s.raio ?? 0.35), g0: r() * 6.283, gv: (r() - 0.5) * 0.6, k: 0.7 + r() * 0.6, tb: r() * 10 });
  const alt = s.altura ?? 9, vento = s.vento ?? [-0.5, 0.2], vel = s.velocidade ?? 0.07, esp = s.espalha ?? 4, t0 = s.tamanho ?? 0.9;
  const cb = linear(s.cor ?? '#1c1b19'), ct = linear(s.cor_topo ?? s.cor ?? '#3a3a36'), fogo = s.fogo ? linear(s.fogo) : null;
  const op = s.opacidade ?? 0.55, tmp = new THREE.Color();
  return {
    obj: pts, props: { opacidade: (v) => { s.opacidade = v; } },
    tick(t) {
      const opv = s.opacidade ?? op;
      for (let i = 0; i < n; i++) {
        const p = it[i], k = (p.f + t * vel) % 1, h = alt * Math.pow(k, 0.85);
        const tur = 0.25 + k * 1.2; // turbulência cresce com a subida
        buf.position[i * 3] = Math.cos(p.a) * p.d * (1 + k * 3) + vento[0] * h * (0.3 + k) + Math.sin(t * 0.7 + p.tb) * tur * 0.4;
        buf.position[i * 3 + 1] = h;
        buf.position[i * 3 + 2] = Math.sin(p.a) * p.d * (1 + k * 3) + vento[1] * h * (0.3 + k) + Math.cos(t * 0.6 + p.tb * 1.3) * tur * 0.4;
        buf.tam[i] = t0 * p.k * (0.6 + k * esp);
        buf.alfa[i] = opv * clamp(k / 0.06) * Math.pow(1 - k, 1.4);
        buf.giro[i] = p.g0 + p.gv * t;
        tmp.copy(cb).lerp(ct, clamp(k * 1.4));
        if (fogo && k < 0.12) tmp.lerp(fogo, (1 - k / 0.12) * 0.85);
        buf.cor[i * 3] = tmp.r; buf.cor[i * 3 + 1] = tmp.g; buf.cor[i * 3 + 2] = tmp.b;
      }
      sujo();
    },
  };
}

// ---------- coluna_agua_part: explosão/torpedo levanta a água ----------
// s: inicio, duracao, altura, largura (raio do jato), n, cor, vento [x,z], seed, repetir (s, opcional: repete a cada N s).
function coluna(ctx, s) {
  const n = s.n ?? 520;
  const gotas = nuvem(ctx, Math.round(n * 0.7), texGota()), nevoa = nuvem(ctx, n - Math.round(n * 0.7), texPuff());
  const g = new THREE.Group(); g.add(nevoa.pts, gotas.pts);
  const r = rng(s.seed ?? 7), H = s.altura ?? 6, R = s.largura ?? 0.6, dur = s.duracao ?? 3.6, ta = dur * 0.32;
  const grav = 2 * H / (ta * ta), v0 = grav * ta, vento = s.vento ?? [-0.3, 0.1];
  const cor = linear(s.cor ?? '#e2e9e5'), sombra = linear(s.cor_sombra ?? '#7d8984'), tmp = new THREE.Color();
  const G = []; for (let i = 0; i < gotas.buf.tam.length; i++) G.push({ a: r() * 6.283, sp: Math.pow(r(), 1.5), v: 0.55 + r() * 0.45, d: r() * 0.18, k: 0.5 + r() });
  const N = []; for (let i = 0; i < nevoa.buf.tam.length; i++) N.push({ a: r() * 6.283, anel: r() < 0.2, h: Math.pow(r(), 0.7), d: 0.1 + r() * 0.5, k: 0.6 + r() * 0.8, g0: r() * 6.283 });
  return {
    obj: g, props: {},
    tick(t) {
      let tt = t - (s.inicio ?? 1); if (s.repetir && tt > 0) tt %= s.repetir;
      g.visible = tt > 0 && tt < dur * 1.6; if (!g.visible) return;
      // borrifo: balística simples, some ao tocar a água
      G.forEach((p, i) => {
        const u = tt - p.d, b = gotas.buf;
        if (u <= 0) { b.alfa[i] = 0; return; }
        const vy = v0 * p.v, y = vy * u - 0.5 * grav * u * u, rad = R * (0.25 + p.sp * 1.6) * (1 + u * 0.8);
        b.position[i * 3] = Math.cos(p.a) * rad + vento[0] * u * u; b.position[i * 3 + 1] = Math.max(0, y); b.position[i * 3 + 2] = Math.sin(p.a) * rad + vento[1] * u * u;
        b.tam[i] = (0.035 + p.sp * 0.09) * p.k * (1 + u * 0.5);
        b.alfa[i] = y < 0 ? 0 : 0.9 * clamp(u / 0.05) * clamp(1 - u / (dur * 0.9));
        b.giro[i] = 0; tmp.copy(sombra).lerp(cor, clamp(y / H + 0.35));
        b.cor[i * 3] = tmp.r; b.cor[i * 3 + 1] = tmp.g; b.cor[i * 3 + 2] = tmp.b;
      });
      // névoa: nasce ao longo da coluna enquanto ela sobe e fica pairando; anel: espalha rente à água
      N.forEach((p, i) => {
        const b = nevoa.buf, u = tt - p.d * ta;
        if (u <= 0) { b.alfa[i] = 0; return; }
        const k = clamp(u / (dur * 1.5));
        if (p.anel) {
          const rr = R * (0.6 + 4.5 * (1 - Math.exp(-u * 1.6)));
          b.position[i * 3] = Math.cos(p.a) * rr; b.position[i * 3 + 1] = 0.25 + u * 0.08; b.position[i * 3 + 2] = Math.sin(p.a) * rr;
          b.tam[i] = R * (2.4 + k * 4) * p.k;
        } else {
          const topo = u < ta ? v0 * u - 0.5 * grav * u * u : H; // topo do jato: sobe até H em ta
          const y = topo * p.h - Math.max(0, u - ta) * 0.35 * p.h * H / dur;
          b.position[i * 3] = Math.cos(p.a) * R * (0.4 + k * 2.2) + vento[0] * u * 1.5; b.position[i * 3 + 1] = Math.max(0.2, y); b.position[i * 3 + 2] = Math.sin(p.a) * R * (0.4 + k * 2.2) + vento[1] * u * 1.5;
          b.tam[i] = R * (0.9 + k * 2.6) * p.k * (0.6 + 0.6 * p.h);
        }
        b.alfa[i] = (p.anel ? 0.18 : 0.32) * clamp(u / 0.25) * Math.pow(1 - k, 1.3);
        b.giro[i] = p.g0 + u * 0.15; tmp.copy(sombra).lerp(cor, 0.55 + 0.45 * (p.anel ? 0.3 : p.h));
        b.cor[i * 3] = tmp.r; b.cor[i * 3 + 1] = tmp.g; b.cor[i * 3 + 2] = tmp.b;
      });
      gotas.sujo(); nevoa.sujo();
    },
  };
}

// ---------- rastro_espuma: esteira branca atrás do navio, colada às ondas do mar_batalha ----------
// s: comprimento, largura [inicio, fim], curva (graus de giro ao longo do rastro; + = vira para a esquerda vista de cima),
// velocidade (rolagem da textura), opacidade, cor, amplitude_mar (igual à do mar_batalha; 0 no mar_water), acima (folga sobre a onda), segmentos.
// props: opacidade, x/z (acompanha um navio que anda).
function texEspuma() {
  if (cacheTex.espuma) return cacheTex.espuma;
  const W = 256, Hh = 512, cv = Object.assign(document.createElement('canvas'), { width: W, height: Hh }), c = cv.getContext('2d');
  const r = rng(21);
  c.fillStyle = 'rgba(255,255,255,0)'; c.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 2200; i++) {
    const u = r(), borda = Math.min(u, 1 - u), dens = borda < 0.06 ? 1 : (Math.abs(u - 0.5) < 0.1 ? 0.8 : 0.07); // bordas do V + miolo turbulento
    if (r() > dens) continue;
    const x = u * W, y = r() * Hh, rx = 1.2 + r() * (borda < 0.06 ? 4 : 3.5), ry = rx * (1.5 + r() * 2.5);
    c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.55})`;
    for (const dy of [-Hh, 0, Hh]) { c.beginPath(); c.ellipse(x, y + dy, rx, ry, (r() - 0.5) * 0.6, 0, 6.283); c.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return (cacheTex.espuma = t);
}
function rastro(_ctx, s) {
  const L = s.comprimento ?? 30, [w0, w1] = s.largura ?? [1.4, 7], seg = s.segmentos ?? 90, col = 8, giro = THREE.MathUtils.degToRad(s.curva ?? 0);
  const pos = [], uv = [], cor = [], idx = [];
  let x = 0, z = 0;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, ang = giro * u, w = w0 + (w1 - w0) * Math.pow(u, 0.7);
    const dx = Math.sin(ang), dz = -Math.cos(ang); // direção do rastro (para trás = -z)
    if (i > 0) { x += dx * L / seg; z += dz * L / seg; }
    for (let j = 0; j <= col; j++) {
      const a = j / col - 0.5; // lateral
      pos.push(x + dz * a * w * -1, 0, z + dx * a * w); uv.push(j / col, u * L / ((w0 + w1) * 0.5) * 0.8);
      const borda = 1 - Math.pow(Math.abs(a) * 2, 3);
      cor.push(1, 1, 1, clamp(i / 3) * Math.pow(1 - u, 1.2) * borda);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < col; j++) { const a = i * (col + 1) + j, b = a + col + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } // face para cima
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4)); geo.setIndex(idx);
  const tex = texEspuma().clone(); tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: s.cor ?? '#d8dfdb', vertexColors: true, transparent: true, opacity: s.opacidade ?? 0.85, depthWrite: false });
  const o = new THREE.Mesh(geo, mat); o.renderOrder = 2;
  const P = geo.attributes.position, base = P.array.slice(), amp = s.amplitude_mar ?? 0.22, folga = s.acima ?? 0.1, v = new THREE.Vector3();
  return {
    obj: o, props: { opacidade: (k) => { mat.opacity = k; }, x: (k) => { o.position.x = k; }, z: (k) => { o.position.z = k; } },
    tick(t) {
      tex.offset.y = t * (s.velocidade ?? 0.12);
      o.updateMatrixWorld(true);
      for (let i = 0; i < P.count; i++) {
        v.set(base[i * 3], 0, base[i * 3 + 2]).applyMatrix4(o.matrixWorld);
        const X = v.x, Z = v.z;
        const y = amp * (Math.sin(X * 0.35 + t * 1.1) * 0.6 + Math.sin(Z * 0.27 - t * 0.8) * 0.5 + Math.sin((X + Z) * 0.9 + t * 1.7) * 0.15);
        P.array[i * 3 + 1] = y + folga - o.position.y;
      }
      P.needsUpdate = true;
    },
  };
}

// ---------- cortina_fibra: duas folhas de cortina de corda (sisal) com uma fresta, balançando ----------
// s: largura (total), altura, fresta (vão), fresta_x (centro do vão), cor, balanco (amplitude), ladrilho (m por textura), seed,
// pregas (amplitude das dobras verticais fixas, m; padrão 0) e pregas_f (frequência, rad/m).
function texFibra(cor) {
  const k = 'fibra' + cor; if (cacheTex[k]) return cacheTex[k];
  const S = 512, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d');
  const r = rng(5), base = new THREE.Color(cor);
  const tom = (f) => { const q = base.clone().multiplyScalar(f); return `rgb(${q.r * 255 | 0},${q.g * 255 | 0},${q.b * 255 | 0})`; };
  let x = 0;
  while (x < S) { // cordas verticais com torção (riscos diagonais) e vãos finos
    const w = 6 + r() * 7, f = 0.7 + r() * 0.5;
    c.fillStyle = tom(f); c.fillRect(x, 0, w, S);
    c.strokeStyle = tom(f * 0.55); c.lineWidth = 1.2;
    for (let y = r() * 6; y < S + 8; y += 4 + r() * 2) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - w * 0.7); c.stroke(); }
    c.fillStyle = tom(f * 1.25); c.fillRect(x + w * 0.3, 0, 1, S); // brilho no meio da corda
    for (let j = 0; j < 30; j++) { c.fillStyle = tom(f * (0.9 + r() * 0.5)); c.fillRect(x + r() * w, r() * S, 1, 3 + r() * 10); } // fiapos
    x += w + (r() < 0.55 ? 1 + r() * 2.5 : 0);
  }
  for (const y of [S * 0.25, S * 0.75]) { c.fillStyle = tom(0.45); c.fillRect(0, y, S, 5); c.fillStyle = tom(0.8); c.fillRect(0, y + 1, S, 1.5); } // amarras
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (cacheTex[k] = t);
}
function cortina(_ctx, s) {
  const g = new THREE.Group(), Lt = s.largura ?? 8, Ht = s.altura ?? 6, vao = s.fresta ?? 2.5, cx = s.fresta_x ?? 0, til = s.ladrilho ?? 0.7;
  const tex = texFibra(s.cor ?? '#8a7650');
  const r = rng(s.seed ?? 4), folhas = [];
  for (const lado of [-1, 1]) {
    const w = lado < 0 ? (cx - vao / 2) + Lt / 2 : Lt / 2 - (cx + vao / 2);
    if (w <= 0.05) continue;
    const geo = new THREE.PlaneGeometry(w, Ht, Math.max(8, Math.round(w * 10)), 40);
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / til, Ht / til); t.offset.set(r(), r());
    const mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    // alfa pelo vão entre cordas: o canvas não tem alfa, então os vãos ficam escuros (sombra); a borda da fresta é irregular pela geometria
    const o = new THREE.Mesh(geo, mat); o.receiveShadow = true;
    o.position.set(lado < 0 ? -Lt / 2 + w / 2 : Lt / 2 - w / 2, 0, 0); g.add(o);
    const P = geo.attributes.position, base = P.array.slice(), fase = r() * 6;
    folhas.push({ o, P, base, geo, lado, w, fase });
  }
  const amp = s.balanco ?? 0.12, pregas = s.pregas ?? 0, pf = s.pregas_f ?? 4; // pregas (m) / pregas_f (rad/m): opcional (06/12, BREU-034 T2)
  return {
    obj: g, props: { balanco: (v) => { s.balanco = v; } },
    tick(t) {
      const A = s.balanco ?? amp;
      for (const f of folhas) {
        for (let i = 0; i < f.P.count; i++) {
          const x = f.base[i * 3], y = f.base[i * 3 + 1];
          const solto = clamp((Ht / 2 - y) / Ht); // preso em cima
          const naBorda = clamp(1 - Math.abs(x - (f.lado < 0 ? f.w / 2 : -f.w / 2)) / (f.w * 0.6)); // borda da fresta mexe mais
          const onda = Math.sin(x * 2.3 + t * 1.3 + f.fase) * 0.6 + Math.sin(x * 5.1 - t * 0.9 + y * 0.8) * 0.25 + Math.sin(t * 0.5 + f.fase) * 0.5;
          f.P.array[i * 3 + 2] = A * solto * (0.35 + naBorda) * onda + pregas * Math.sin(x * pf + f.fase + Math.sin(x * pf * 0.37) * 1.3) * (0.55 + 0.45 * solto); // pregas: dobras fixas do pano
          f.P.array[i * 3] = x - f.lado * A * 0.4 * solto * naBorda * (0.5 + 0.5 * Math.sin(t * 0.7 + f.fase));
        }
        f.P.needsUpdate = true; f.geo.computeVertexNormals();
      }
    },
  };
}

export const PECAS_PARTICULAS = {
  fumaca_particulas: fumaca,
  coluna_agua_part: coluna,
  rastro_espuma: rastro,
  cortina_fibra: cortina,
};
