// Fundo do mar, 2015 (Claude secundário, 06/12/2026, BREU-034 T5): os robôs que acharam o Musashi.
//   robo_auv      · robô autônomo amarelo em forma de torpedo (sem luz forte: acha pelo sonar), luzinhas de navegação,
//                   leque do sonar por baixo · props x, y, z, rumo (graus, 0 = +x), arfagem (graus), sonar (0..1), visivel
//   robo_rov      · robô com câmera (armação, flutuador amarelo, propulsores) e UMA luz spot para a frente e para baixo;
//                   a luz pode projetar a sombra de uma cortina ondulando (SpotLight.map, three.js) · props x, y, z, rumo,
//                   inclina (graus para baixo), luz (multiplicador), cortina (0..1), visivel. Registra `luz` (a poeira com
//                   `feixe` = id do robô só brilha dentro do cone).
//   sonar_faixas  · faixas do sonar "cortando grama" no leito: cada faixa se revela de `de` até `ate` entre t0 e t1;
//                   `achado` = mancha clara (o eco do casco) que aparece e pulsa · props opacidade
// Tudo é função de t (render quadro a quadro determinístico). Escala do episódio 1:20 (casco de 13 m = 263 m).
import * as THREE from 'three';

const RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const cache = {};

function brilho() { // disco radial para luzinhas
  if (cache.disco) return cache.disco;
  const cv = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return (cache.disco = new THREE.CanvasTexture(cv));
}
function pontinho(cor, tam) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho(), color: cor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.scale.setScalar(tam); return m;
}
function moverProps(g, extra = {}) {
  return {
    x: (v) => { g.position.x = v; }, y: (v) => { g.position.y = v; }, z: (v) => { g.position.z = v; },
    rumo: (v) => { g.rotation.y = -v * RAD; }, visivel: (v) => { g.visible = v > 0.5; }, ...extra,
  };
}

// ---------- robo_auv ----------
// s.comprimento (0,3 m = ~6 m reais), s.cor ('#d8a21c'), s.pos, s.rumo
function auv(_ctx, s) {
  const g = new THREE.Group(), corpo = new THREE.Group(); g.add(corpo);
  const L = s.comprimento ?? 0.3, R = L * 0.075;
  const am = new THREE.MeshStandardMaterial({ color: s.cor ?? '#d8a21c', roughness: 0.45, metalness: 0.1 });
  const pr = new THREE.MeshStandardMaterial({ color: '#1a1c1e', roughness: 0.6 });
  const tubo = new THREE.Mesh(new THREE.CapsuleGeometry(R, L - 2 * R, 6, 16), am); tubo.rotation.z = Math.PI / 2; corpo.add(tubo);
  const faixa = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.01, L * 0.08, 16), pr); faixa.rotation.z = Math.PI / 2; faixa.position.x = L * 0.12; corpo.add(faixa);
  for (const [ry, rz] of [[0, 0], [Math.PI / 2, 0]]) { // aletas em cruz na popa
    const a = new THREE.Mesh(new THREE.BoxGeometry(L * 0.12, R * 3.2, R * 0.15), pr); a.position.x = -L * 0.42; a.rotation.x = ry; a.rotation.z = rz; corpo.add(a);
  }
  const helice = new THREE.Mesh(new THREE.TorusGeometry(R * 0.9, R * 0.12, 6, 16), pr); helice.rotation.y = Math.PI / 2; helice.position.x = -L * 0.5; corpo.add(helice);
  const nav = pontinho(s.cor_luz ?? '#9fe8ff', L * 0.18); nav.position.set(L * 0.1, R * 1.05, 0); corpo.add(nav);
  const pisca = pontinho('#ffffff', L * 0.12); pisca.position.set(-L * 0.25, R * 1.05, 0); corpo.add(pisca);
  // leque do sonar: dois triângulos finos para os lados, aditivos, que "varrem" (só aparecem no pulso)
  const lm = new THREE.MeshBasicMaterial({ color: s.cor_sonar ?? '#7fd6e0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true });
  const alcance = s.alcance ?? 1.6, h = s.altura_sonar ?? 1.2;
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -L * 0.15, -h, alcance, L * 0.15, -h, alcance, 0, 0, 0, L * 0.15, -h, -alcance, -L * 0.15, -h, -alcance], 3));
  const leque = new THREE.Mesh(lg, lm); corpo.add(leque);
  g.traverse((o) => { if (o.isMesh && o !== leque) { o.castShadow = true; o.receiveShadow = true; } });
  if (s.pos) g.position.set(...s.pos); g.rotation.y = -(s.rumo ?? 0) * RAD;
  let son = s.sonar ?? 0;
  return {
    obj: g,
    props: moverProps(g, { arfagem: (v) => { corpo.rotation.z = v * RAD; }, sonar: (v) => { son = v; } }),
    tick(t) {
      helice.rotation.x = t * 20;
      const pulso = Math.pow(0.5 + 0.5 * Math.cos(t * Math.PI * 2 / 1.5), 6); // um "ping" a cada 1,5 s
      lm.opacity = son * (0.05 + 0.22 * pulso);
      pisca.material.opacity = (t % 2) < 0.12 ? 1 : 0.05;
      corpo.position.y = Math.sin(t * 0.7) * L * 0.02;
    },
  };
}

// ---------- robo_rov ----------
// s.tamanho (0,16 m), s.luz {cor, intensidade, angulo, penumbra, distancia, sombra}, s.pos, s.rumo, s.inclina
// cortina: textura de listras verticais onduladas (cordas de sisal) projetada pela luz quando a prop cortina > 0.
function texCortina(t, forca) {
  const S = 256;
  if (!cache.cort) { const cv = Object.assign(document.createElement('canvas'), { width: S, height: S }); cache.cort = { cv, tex: new THREE.CanvasTexture(cv) }; }
  const { cv, tex } = cache.cort, c = cv.getContext('2d');
  const img = c.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, rr = Math.hypot(u - 0.5, v - 0.5) * 2;
    const onda = Math.sin(v * 9 + t * 1.3) * 0.035 + Math.sin(v * 3.1 - t * 0.7) * 0.05;
    const corda = 0.5 + 0.5 * Math.sin((u + onda) * Math.PI * 2 * 11 + Math.sin(u * 40) * 0.6);
    const sombra = Math.pow(corda, 3) * 0.8 + 0.2 * Math.sin((u + onda * 1.6) * Math.PI * 2 * 29) ** 2;
    const k = 1 - forca * clamp(sombra * 1.15);
    const borda = 1 - sstep(0.75, 1, rr) * 0.25;
    const val = clamp(k * borda) * 255;
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = val; d[i + 3] = 255;
  }
  c.putImageData(img, 0, 0); tex.needsUpdate = true; return tex;
}
function rov(ctx, s) {
  const g = new THREE.Group(), corpo = new THREE.Group(); g.add(corpo);
  const T = s.tamanho ?? 0.16;
  const am = new THREE.MeshStandardMaterial({ color: s.cor ?? '#d9a51e', roughness: 0.5 });
  const pr = new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.6, metalness: 0.3 });
  const flut = new THREE.Mesh(new THREE.BoxGeometry(T, T * 0.32, T * 0.7), am); flut.position.y = T * 0.36; corpo.add(flut);
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { // armação
    const b = new THREE.Mesh(new THREE.BoxGeometry(T * 0.05, T * 0.55, T * 0.05), pr); b.position.set(x * T * 0.45, 0, z * T * 0.3); corpo.add(b);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(T, T * 0.06, T * 0.65), pr); base.position.y = -T * 0.26; corpo.add(base);
  for (const z of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(T * 0.09, T * 0.09, T * 0.22, 12), pr); p.rotation.z = Math.PI / 2; p.position.set(-T * 0.5, 0, z * T * 0.26); corpo.add(p); }
  const cam = new THREE.Mesh(new THREE.SphereGeometry(T * 0.1, 12, 8), pr); cam.position.set(T * 0.5, 0, 0); corpo.add(cam);
  const L = s.luz ?? {};
  const luz = new THREE.SpotLight(new THREE.Color(L.cor ?? '#d8ecf0'), (L.intensidade ?? 160) * ctx.multLuz, L.distancia ?? 16, (L.angulo ?? 30) * RAD, L.penumbra ?? 0.6, L.decaimento ?? 2);
  luz.position.set(T * 0.55, 0, 0); luz.castShadow = L.sombra ?? true; luz.shadow.mapSize.set(2048, 2048); luz.shadow.bias = -0.0004; luz.shadow.camera.near = 0.1;
  const alvo = new THREE.Object3D(); alvo.position.set(4, 0, 0); corpo.add(alvo); luz.target = alvo; corpo.add(luz);
  const farol = pontinho(L.cor ?? "#e8f6ff", T * 0.35); farol.material.fog = false; farol.position.set(T * 0.56, 0, 0); corpo.add(farol);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  if (s.pos) g.position.set(...s.pos); g.rotation.y = -(s.rumo ?? 0) * RAD; corpo.rotation.z = -(s.inclina ?? 30) * RAD;
  const I0 = luz.intensity; let mult = 1, cort = 0, ultimo = -1;
  return {
    obj: g, luz,
    props: moverProps(g, { inclina: (v) => { corpo.rotation.z = -v * RAD; }, luz: (v) => { mult = v; }, cortina: (v) => { cort = v; } }),
    tick(t) {
      luz.intensity = I0 * mult; farol.material.opacity = clamp(mult); luz.visible = mult > 0.002;
      if (cort > 0.01) { const q = Math.round(t * 12) / 12; if (q !== ultimo) { luz.map = texCortina(q, cort); ultimo = q; } }
      else if (luz.map) { luz.map = null; ultimo = -1; }
      corpo.position.y = Math.sin(t * 0.9) * T * 0.04;
    },
  };
}

// ---------- sonar_faixas ----------
// s.y (altura das faixas, rente ao leito), s.largura (0,9 m), s.cor ('#6fc2cc'), s.forca (0,35),
// s.faixas [{de:[x,z], ate:[x,z], t0, t1}], s.achado {centro:[x,z], tam:[larg, comp], rumo (graus), t, cor}
function texVarredura() {
  if (cache.varr) return cache.varr;
  const S = 256, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), c = cv.getContext('2d');
  const img = c.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = y / S, borda = Math.sin(v * Math.PI); // escuro no meio (linha do robô), claro nas bordas, como sonar de varredura lateral
    const meio = sstep(0.04, 0.16, Math.abs(v - 0.5));
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, grao = 0.45 + 0.55 * (h - Math.floor(h)); // salpicado do sonar (ruído por pixel)
    const val = clamp(borda * meio * (0.4 + 0.6 * grao)) * 255;
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = val; d[i + 3] = 255;
  }
  c.putImageData(img, 0, 0); const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; return (cache.varr = tex);
}
function sonarFaixas(_ctx, s) {
  const g = new THREE.Group(), y = s.y ?? 0, W = s.largura ?? 0.9, forca = s.forca ?? 0.35;
  const cor = new THREE.Color(s.cor ?? '#6fc2cc');
  const faixas = (s.faixas ?? []).map((f) => {
    const [x0, z0] = f.de, [x1, z1] = f.ate, comp = Math.hypot(x1 - x0, z1 - z0);
    const tex = texVarredura().clone(); tex.needsUpdate = true; tex.repeat.set(comp / 2, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: cor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
    const geo = new THREE.PlaneGeometry(1, W); geo.rotateX(-Math.PI / 2); geo.translate(0.5, 0, 0);
    const m = new THREE.Mesh(geo, mat); m.position.set(x0, y, z0); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.scale.x = 0.001;
    g.add(m); return { m, mat, comp, f };
  });
  let ach = null;
  if (s.achado) {
    const a = s.achado, mat = new THREE.MeshBasicMaterial({ map: brilho(), color: new THREE.Color(a.cor ?? '#d8f4f6'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
    const geo = new THREE.PlaneGeometry(a.tam?.[0] ?? 1, a.tam?.[1] ?? 6); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.set(a.centro[0], y + 0.01, a.centro[1]); m.rotation.y = -(a.rumo ?? 0) * RAD; g.add(m); ach = { m, mat, a };
  }
  let op = 1;
  return {
    obj: g, props: { opacidade: (v) => { op = v; } },
    tick(t) {
      for (const { m, mat, comp, f } of faixas) {
        const p = clamp((t - f.t0) / (f.t1 - f.t0));
        m.scale.x = Math.max(0.001, p * comp); mat.opacity = op * forca * (p > 0 ? 1 : 0); m.visible = p > 0 && op > 0.002;
        mat.map.repeat.x = Math.max(0.01, p * comp / 2);
      }
      if (ach) { const k = sstep(ach.a.t, ach.a.t + 0.8, t); ach.mat.opacity = op * k * (0.55 + 0.25 * Math.sin(t * 4)); ach.m.visible = k > 0 && op > 0.002; }
    },
  };
}

// ---------- iate ----------
// iate moderno branco (casco fino e alto, 3 conveses escalonados com faixa escura de janelas, mastro com radar).
// s.comprimento (6,3 m = 126 m), s.cor, s.janelas · props x, z, visivel. Proa em +x.
function iate(_ctx, s) {
  const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
  const L = s.comprimento ?? 6.3, B = L * 0.15, H = L * 0.07;
  const mb = new THREE.MeshStandardMaterial({ color: s.cor ?? '#e9e9e4', roughness: 0.35, metalness: 0.05 });
  const mj = new THREE.MeshStandardMaterial({ color: s.janelas ?? '#1d252b', roughness: 0.15, metalness: 0.4 });
  const forma = new THREE.Shape(); // planta do casco: popa reta, proa fina
  forma.moveTo(-L / 2, -B / 2); forma.lineTo(L * 0.18, -B / 2); forma.quadraticCurveTo(L * 0.42, -B * 0.42, L / 2, 0);
  forma.quadraticCurveTo(L * 0.42, B * 0.42, L * 0.18, B / 2); forma.lineTo(-L / 2, B / 2); forma.lineTo(-L / 2, -B / 2);
  const casco = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: H * 1.3, bevelEnabled: false }), mb);
  casco.rotation.x = -Math.PI / 2; casco.position.y = -H * 0.45; piv.add(casco);
  const faixaJ = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: H * 0.12, bevelEnabled: false }), mj);
  faixaJ.rotation.x = -Math.PI / 2; faixaJ.scale.set(1.002, 1.002, 1); faixaJ.position.y = H * 0.5; piv.add(faixaJ);
  const decks = [[0.62, 0.7, -0.06], [0.46, 0.6, -0.04], [0.28, 0.5, 0.0]];
  decks.forEach(([cl, cb, dx], i) => {
    const y = H * (0.85 + i * 0.62);
    const d = new THREE.Mesh(new THREE.BoxGeometry(L * cl, H * 0.5, B * cb), mb); d.position.set(L * dx, y, 0); piv.add(d);
    const j = new THREE.Mesh(new THREE.BoxGeometry(L * cl * 0.98, H * 0.16, B * cb * 1.01), mj); j.position.set(L * dx, y + H * 0.04, 0); piv.add(j);
    const aba = new THREE.Mesh(new THREE.BoxGeometry(L * cl * 1.04, H * 0.06, B * cb * 1.12), mb); aba.position.set(L * dx, y + H * 0.28, 0); piv.add(aba);
  });
  const mastro = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.006, L * 0.008, H * 1.6, 8), mb); mastro.position.set(L * 0.04, H * 3.1, 0); piv.add(mastro);
  const radar = new THREE.Mesh(new THREE.SphereGeometry(L * 0.022, 12, 8), mb); radar.position.set(L * 0.04, H * 3.9, 0); piv.add(radar);
  const guindaste = new THREE.Mesh(new THREE.BoxGeometry(L * 0.012, H * 1.2, L * 0.012), new THREE.MeshStandardMaterial({ color: '#d0a020', roughness: 0.5 }));
  guindaste.position.set(-L * 0.47, H * 1.3, B * 0.1); guindaste.rotation.z = 0.5; piv.add(guindaste);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (s.pos) g.position.set(...s.pos); g.rotation.y = -(s.rumo ?? 0) * RAD;
  return { obj: g, props: { x: (v) => { g.position.x = v; }, z: (v) => { g.position.z = v; }, visivel: (v) => { g.visible = v > 0.5; } },
    tick(t) { piv.rotation.x = Math.sin(t * 0.5) * 0.006; piv.position.y = Math.sin(t * 0.7) * 0.008; } };
}

export const PECAS_FUNDO = { robo_auv: auv, robo_rov: rov, sonar_faixas: sonarFaixas, iate };
