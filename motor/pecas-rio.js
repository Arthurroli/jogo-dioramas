// Rio noturno (Claude, 29/11/2026): rio violeta brilhante entre margens de grama e rocha azul, pinheiros,
// rochedo e capela no alto, céu estrelado. A partir de referencias/rio-noturno/ref-01.png. Peças "rio_*".
// rio_ceu · rio_terreno (relevo com o leito escavado; guarda a altura para as outras peças) · rio_agua (brilho animado)
// rio_pinheiro · rio_rocha · rio_capela · rio_tufos (grama e flores amarelas sobre o relevo)
import * as THREE from 'three';
import { rng } from './util.js';

const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function tex(w, h, pintar, rep = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function hash(x, y, s) { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
function ruido(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s = 0) => ruido(x, y, s) * 0.55 + ruido(x * 2.1, y * 2.1, s + 1) * 0.3 + ruido(x * 4.3, y * 4.3, s + 2) * 0.15;

// relevo compartilhado: as peças com "no_chao" pegam a altura daqui (terreno vem antes na cena)
export const RELEVO = { altura: () => 0, centro: () => 0, meia: () => 3 };
const apoiar = (s) => { if (s.no_chao && s.pos) s.pos = [s.pos[0], RELEVO.altura(s.pos[0], s.pos[2]) + (s.pos[1] ?? 0), s.pos[2]]; };

function interp(pts, z) { // pts [[z, v], ...] em z decrescente ou crescente
  const p = [...pts].sort((a, b) => a[0] - b[0]);
  if (z <= p[0][0]) return p[0][1]; if (z >= p[p.length - 1][0]) return p[p.length - 1][1];
  for (let i = 1; i < p.length; i++) if (z <= p[i][0]) { const k = (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k; }
  return 0;
}

function texRuido(seed, base, var_ = 40, n = 512, fendas = 260) {
  return tex(n, n, (g, W, H) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1800; i++) {
      const x = r() * W, y = r() * H, s = 2 + r() * 18, k = (r() - 0.5) * var_;
      g.fillStyle = k > 0 ? `rgba(255,255,255,${k / 255})` : `rgba(0,0,0,${-k / 255})`;
      g.beginPath(); g.ellipse(x, y, s, s * (0.3 + r() * 0.7), r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < fendas; i++) { // fendas
      g.strokeStyle = `rgba(0,0,10,${0.15 + r() * 0.25})`; g.lineWidth = 1 + r() * 2; g.beginPath();
      let x = r() * W, y = r() * H; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 40; y += r() * 30; g.lineTo(x, y); } g.stroke();
    }
  }, [1, 1]);
}

export const PECAS_RIO = {
  // Céu: cúpula com degradê azul-violeta, nuvens em faixas, estrelas e aglomerado denso no alto.
  rio_ceu(ctx, s) {
    const t = tex(4096, 2048, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#03020e'); gr.addColorStop(0.26, '#05041a'); gr.addColorStop(0.33, '#100a4a');
      gr.addColorStop(0.38, '#1c1488'); gr.addColorStop(0.5, '#2c22b0'); gr.addColorStop(1, '#0a0930');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const r = rng(s.seed ?? 5);
      g.save(); g.filter = 'blur(22px)';
      for (let i = 0; i < 260; i++) { // nuvens violeta/azuis
        const y = H * (0.32 + r() * 0.17), x = r() * W, rx = 160 + r() * 520, ry = 30 + r() * 90;
        const c = r() < 0.5 ? '90,70,230' : r() < 0.6 ? '60,90,240' : '130,80,230';
        g.fillStyle = `rgba(${c},${0.18 + r() * 0.3})`; g.beginPath(); g.ellipse(x, y, rx, ry, (r() - 0.5) * 0.3, 0, 7); g.fill();
      }
      for (let i = 0; i < 140; i++) { // nuvens escuras que recortam
        const y = H * (0.33 + r() * 0.15), x = r() * W;
        g.fillStyle = `rgba(4,3,24,${0.2 + r() * 0.3})`; g.beginPath(); g.ellipse(x, y, 120 + r() * 400, 24 + r() * 60, 0, 0, 7); g.fill();
      }
      g.restore();
      const estrela = (x, y, s2, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, s2, s2); };
      for (let i = 0; i < 1400; i++) estrela(r() * W, r() * H * 0.45, r() < 0.06 ? 2 : 1, 0.3 + r() * 0.6);
      for (let i = 0; i < 1600; i++) { // aglomerado denso no alto
        const y = H * (0.2 + Math.pow(r(), 1.2) * 0.13), x = r() * W;
        estrela(x, y, r() < 0.3 ? 3 : 2, 0.6 + r() * 0.4);
      }
    });
    t.wrapS = THREE.RepeatWrapping; t.offset.x = (s.giro ?? 0) / 360;
    const m = new THREE.Mesh(new THREE.SphereGeometry(s.raio ?? 160, 48, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.renderOrder = -10;
    return { obj: m, props: {} };
  },

  // Relevo: leito do rio escavado; margem esquerda alta e íngreme (rocha), direita mais baixa; morro ao fundo.
  // centro [[z,x]], largura [[z,m]], esq/dir {altura, rampa, sobe}, morro {z, rampa, altura, x, largura}
  rio_terreno(ctx, s) {
    const X0 = s.x ?? [-40, 40], Z0 = s.z ?? [-95, 14], seg = s.passo ?? 0.25, sd = s.seed ?? 3;
    const C = s.centro ?? [[0, 0]], LG = s.largura ?? [[0, 7]];
    const E = { altura: 2.4, rampa: 0.9, sobe: 0.08, ...(s.esq ?? {}) }, D = { altura: 1.0, rampa: 1.6, sobe: 0.05, ...(s.dir ?? {}) };
    const morros = s.morros ?? [];
    const fundo = s.fundo ?? -0.7;
    const cx0 = (z) => interp(C, z);
    const alt = (x, z) => {
      const cx = interp(C, z), meia = interp(LG, z) / 2 + (fbm(z * 0.25, x > cx0(z) ? 3 : 7, sd + 4) - 0.5) * (s.beira ?? 1.6), d = x - cx;
      let h;
      const rug = (fbm(x * 0.35, z * 0.35, sd) - 0.5) * (s.rugosidade ?? 1);
      if (Math.abs(d) < meia) h = fundo;
      else if (d < 0) { const e = -d - meia; h = fundo + (E.altura - fundo) * ss(0, E.rampa, e) + e * E.sobe + rug * 1.2 * ss(0, 2, e); }
      else { const e = d - meia; h = fundo + (D.altura - fundo) * ss(0, D.rampa, e) + e * D.sobe + rug * 0.8 * ss(0, 2, e); }
      for (const M of morros) {
        const k = ss(M.z, M.z - (M.rampa ?? 6), z) * (M.largura ? 1 - ss(M.largura / 2, M.largura / 2 + 8, Math.abs(x - (M.x ?? 0))) : 1);
        if (k > 0.001) h = Math.max(h, (M.altura + rug * 2) * k);
      }
      return h;
    };
    RELEVO.altura = alt; RELEVO.centro = (z) => interp(C, z); RELEVO.meia = (z) => interp(LG, z) / 2;
    const nx = Math.round((X0[1] - X0[0]) / seg), nz = Math.round((Z0[1] - Z0[0]) / seg);
    const geo = new THREE.PlaneGeometry(X0[1] - X0[0], Z0[1] - Z0[0], nx, nz);
    geo.rotateX(-Math.PI / 2); geo.translate((X0[0] + X0[1]) / 2, 0, (Z0[0] + Z0[1]) / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, alt(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const n = geo.attributes.normal, cor = new Float32Array(p.count * 3), uv = geo.attributes.uv;
    const grama = new THREE.Color(s.grama ?? '#2f8f3c'), grama2 = new THREE.Color(s.grama2 ?? '#1f6b46');
    const rocha = new THREE.Color(s.rocha ?? '#3f52a8'), rocha2 = new THREE.Color(s.rocha2 ?? '#2a3577'), leito = new THREE.Color('#14105a');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
      const v = fbm(x * 0.6, z * 0.6, sd + 7);
      const kg = ss(0.72, 0.86, ny);
      c.copy(rocha).lerp(rocha2, v);
      const cg = grama.clone().lerp(grama2, fbm(x * 0.3, z * 0.3, sd + 9));
      c.lerp(cg, kg);
      if (y < -0.2) c.lerp(leito, ss(-0.2, fundo, y));
      cor.set([c.r, c.g, c.b], i * 3);
      uv.setXY(i, x / 4, z / 4 + y / 4); // textura segue o mundo; a encosta não estica tanto
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const map = texRuido(sd + 20, '#b8b8c0', 70);
    const m = sombra(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, metalness: 0, flatShading: !!s.facetado })), true, true);
    return { obj: m, props: {} };
  },

  // Água: brilho violeta com manchas rosadas e cintilância branca; duas camadas correm em velocidades diferentes.
  rio_agua(ctx, s) {
    const L = s.largura ?? 14, P = s.profundidade ?? 110, tile = s.ladrilho ?? 3.5, sd = s.seed ?? 8;
    const base = tex(1024, 1024, (g, W, H) => {
      const r = rng(sd);
      g.fillStyle = s.cor ?? '#2216c4'; g.fillRect(0, 0, W, H);
      g.save(); g.filter = 'blur(3px)';
      const desenhaRep = (fn) => { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) fn(ox, oy); };
      for (let i = 0; i < 260; i++) { // cachos: várias manchas pequenas juntas
        const cx = r() * W, cy = r() * H, q = r(), nk = 5 + Math.floor(r() * 10), esp = 12 + r() * 40;
        const col = q < 0.5 ? '80,70,255' : q < 0.8 ? '150,80,255' : '235,120,255';
        for (let k = 0; k < nk; k++) {
          const x = cx + (r() - 0.5) * esp * 2, y = cy + (r() - 0.5) * esp, rx = 3 + Math.pow(r(), 2) * 16, ry = rx * (0.4 + r() * 0.6), a = 0.35 + r() * 0.45, ang = (r() - 0.5) * 1.2;
          desenhaRep((ox, oy) => { g.fillStyle = `rgba(${col},${a})`; g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, ang, 0, 7); g.fill(); });
        }
      }
      for (let i = 0; i < 160; i++) { // vales escuros entre as ondas
        const x = r() * W, y = r() * H, rx = 20 + r() * 60, ry = rx * 0.3;
        desenhaRep((ox, oy) => { g.fillStyle = `rgba(12,8,100,${0.3 + r() * 0.35})`; g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, 0, 0, 7); g.fill(); });
      }
      g.restore();
    }, [L / tile, P / tile]);
    const brilho = tex(1024, 1024, (g, W, H) => {
      const r = rng(sd + 1); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 700; i++) {
        const x = r() * W, y = r() * H, s2 = 1.5 + Math.pow(r(), 3) * 9, a = 0.4 + r() * 0.6;
        const rg = g.createRadialGradient(x, y, 0, x, y, s2 * 3);
        rg.addColorStop(0, `rgba(255,240,255,${a})`); rg.addColorStop(0.3, `rgba(255,170,255,${a * 0.5})`); rg.addColorStop(1, 'rgba(160,80,255,0)');
        g.fillStyle = rg; g.fillRect(x - s2 * 3, y - s2 * 3, s2 * 6, s2 * 6);
      }
    }, [L / (tile * 0.8), P / (tile * 0.8)]);
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(L, P); geo.rotateX(-Math.PI / 2);
    const m1 = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: base, color: new THREE.Color(s.tom ?? '#ffffff').multiplyScalar(s.forca ?? 1) }));
    const m2 = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: brilho, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color('#ffffff').multiplyScalar(s.cintilancia ?? 1.2) }));
    m2.position.y = 0.01; m2.renderOrder = 2;
    g.add(m1, m2);
    const v = s.velocidade ?? 0.35;
    return { obj: g, props: {}, tick(t) {
      base.offset.set(Math.sin(t * 0.3) * 0.02, t * v / tile);
      brilho.offset.set(-t * 0.02, t * v * 1.6 / tile);
      m2.material.opacity = 0.85 + 0.15 * Math.sin(t * 5.3);
    } };
  },

  // Pinheiro: tronco + camadas de cone serrilhadas, verde escuro com pontas claras.
  rio_pinheiro(ctx, s) {
    apoiar(s);
    const A = s.altura ?? 10, R = s.raio ?? A * 0.3, n = s.camadas ?? 11, r = rng(s.seed ?? 31), base = s.tronco_livre ?? 0.3;
    const g = new THREE.Group();
    const tCasca = tex(128, 512, (c, W, H) => {
      const q = rng(3); c.fillStyle = s.casca ?? '#6b4a52'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 160; i++) { c.fillStyle = q() < 0.5 ? 'rgba(20,10,30,0.35)' : 'rgba(150,170,230,0.25)'; c.fillRect(q() * W, q() * H, 2 + q() * 5, 20 + q() * 60); }
    }, [2, 2]);
    const tronco = sombra(new THREE.Mesh(new THREE.CylinderGeometry(A * 0.018, A * 0.035, A * 0.75, 9), new THREE.MeshStandardMaterial({ map: tCasca, roughness: 0.9 })));
    tronco.position.y = A * 0.375; g.add(tronco);
    const verde = new THREE.Color(s.cor ?? '#24704a'), ponta = new THREE.Color(s.ponta ?? '#68c078');
    const agulha = tex(256, 256, (c, W, H) => { const q = rng(77); c.fillStyle = '#e0e0e0'; c.fillRect(0, 0, W, H); for (let i = 0; i < 1400; i++) { const x = q() * W, y = q() * H; c.strokeStyle = q() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)'; c.lineWidth = 1 + q() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (q() - 0.5) * 10, y + 6 + q() * 10); c.stroke(); } }, [3, 2]);
    const mat = new THREE.MeshStandardMaterial({ map: agulha, vertexColors: true, roughness: 0.9, flatShading: false });
    const y0 = A * base, hCopa = A - y0;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), rr = R * (1 - k * 0.85) * (0.9 + r() * 0.2), hh = hCopa / n * 2.6, y = y0 + k * hCopa * 0.86;
      const seg = 16 + Math.floor(r() * 6);
      const geo = new THREE.ConeGeometry(rr, hh, seg, 2, true);
      const p = geo.attributes.position, cor = new Float32Array(p.count * 3), c = new THREE.Color();
      for (let j = 0; j < p.count; j++) {
        const py = p.getY(j);
        if (py < -hh / 2 + 0.01) { // borda de baixo serrilhada e caída
          const ang = Math.round((Math.atan2(p.getZ(j), p.getX(j)) + 7) * 50) % 314, hs = hash(ang, i, s.seed ?? 31), f = 0.88 + hs * 0.25; p.setX(j, p.getX(j) * f); p.setZ(j, p.getZ(j) * f); p.setY(j, py - hs * hh * 0.15);
        }
        const kk = (py + hh / 2) / hh; c.copy(ponta).lerp(verde, Math.min(1, kk * 1.3 + 0.1)).multiplyScalar(0.85 + r() * 0.3);
        cor.set([c.r, c.g, c.b], j * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cor, 3)); geo.computeVertexNormals();
      const cone = sombra(new THREE.Mesh(geo, mat)); cone.position.y = y + hh / 2; cone.rotation.y = r() * 6; g.add(cone);
    }
    return { obj: g, props: {} };
  },

  // Rocha: icosaedro deformado, facetado, azul acinzentado. tam [x,y,z]
  rio_rocha(ctx, s) {
    apoiar(s);
    const [sx, sy, sz] = s.tam ?? [2, 1.5, 2], r = rng(s.seed ?? 41);
    const geo = new THREE.IcosahedronGeometry(1, s.detalhe ?? 2);
    const p = geo.attributes.position, v = new THREE.Vector3(), sd = r() * 100;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.75 + fbm(v.x * 1.6 + sd, v.y * 1.6 + v.z * 1.3, 4) * 0.55;
      v.multiplyScalar(k); v.y = v.y < 0 ? v.y * 0.3 : v.y;
      p.setXYZ(i, v.x * sx / 2, v.y * sy, v.z * sz / 2);
    }
    geo.computeVertexNormals();
    const map = texRuido((s.seed ?? 41) + 3, '#c0c4d0', 90, 256, 25);
    const m = sombra(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: s.cor ?? '#4a5fb8', roughness: 0.9, flatShading: true })));
    return { obj: m, props: {} };
  },

  // Capela: nave com telhado de duas águas, torre com campanário e agulha. Janelas com luz fraca.
  rio_capela(ctx, s) {
    apoiar(s);
    const L = s.largura ?? 5, C = s.comprimento ?? 9, A = s.altura ?? 4, T = s.torre ?? 9;
    const g = new THREE.Group();
    const tp = texRuido(51, '#c0c4d8', 60, 256, 40);
    const parede = new THREE.MeshStandardMaterial({ map: tp, color: s.cor ?? '#5a6590', roughness: 0.9 });
    const telha = new THREE.MeshStandardMaterial({ color: s.telhado ?? '#2a3050', roughness: 0.8, flatShading: true });
    const luz = new THREE.MeshBasicMaterial({ color: s.janela ?? '#c8b070' });
    const escuro = new THREE.MeshBasicMaterial({ color: '#05050f' });
    const caixa = (mat, x, y, z, w, h, d) => { const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); g.add(m); return m; };
    caixa(parede, 0, A / 2, 0, L, A, C);
    const tel = new THREE.Shape([new THREE.Vector2(-L / 2 - 0.3, 0), new THREE.Vector2(L / 2 + 0.3, 0), new THREE.Vector2(0, L * 0.55)]);
    const tg = new THREE.ExtrudeGeometry(tel, { depth: C + 0.4, bevelEnabled: false }); tg.translate(0, 0, -(C + 0.4) / 2);
    const tm = sombra(new THREE.Mesh(tg, telha)); tm.position.y = A; g.add(tm);
    const ot = new THREE.Shape([new THREE.Vector2(-L / 2, 0), new THREE.Vector2(L / 2, 0), new THREE.Vector2(0, L * 0.5)]);
    for (const zz of [C / 2, -C / 2]) { const o = sombra(new THREE.Mesh(new THREE.ShapeGeometry(ot), parede)); o.position.set(0, A, zz); if (zz < 0) o.rotation.y = Math.PI; g.add(o); }
    // torre na frente (+z)
    const tw = L * 0.42, tz = C / 2 - tw / 2;
    caixa(parede, 0, T / 2, tz, tw, T, tw);
    for (const [dx, dz, ry] of [[0, tw / 2 + 0.01, 0], [tw / 2 + 0.01, 0, Math.PI / 2], [-tw / 2 - 0.01, 0, Math.PI / 2], [0, -tw / 2 - 0.01, 0]]) {
      const j = new THREE.Mesh(new THREE.PlaneGeometry(tw * 0.38, T * 0.13), escuro); j.position.set(dx, T * 0.82, tz + dz); j.rotation.y = ry; g.add(j);
      const j2 = new THREE.Mesh(new THREE.PlaneGeometry(tw * 0.3, T * 0.1), luz); j2.position.set(dx * 1.001, T * 0.5, tz + dz * 1.001); j2.rotation.y = ry; g.add(j2);
    }
    caixa(telha, 0, T + 0.1, tz, tw + 0.3, 0.2, tw + 0.3);
    const ag = sombra(new THREE.Mesh(new THREE.ConeGeometry(tw * 0.75, T * 0.45, 4), telha)); ag.position.set(0, T + 0.2 + T * 0.225, tz); ag.rotation.y = Math.PI / 4; g.add(ag);
    for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) { // janelas laterais
      const j = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.1), luz); j.position.set(sx * (L / 2 + 0.01), A * 0.55, -C / 2 + 1.5 + i * (C - 3) / 2); j.rotation.y = sx * Math.PI / 2; g.add(j);
    }
    return { obj: g, props: {} };
  },

  // Tufos de grama e flores amarelas sobre o relevo, na faixa de margem [dist_min, dist_max] da beira do rio.
  rio_tufos(ctx, s) {
    const n = s.quantidade ?? 3000, r = rng(s.seed ?? 61), Z = s.z ?? [-40, 10], dmin = s.dist_min ?? 0.2, dmax = s.dist_max ?? 10;
    const lados = s.lados ?? [-1, 1], flor = !!s.flores;
    const tGrama = tex(256, 256, (g, W, H) => {
      const q = rng(9);
      for (let i = 0; i < 70; i++) {
        const x = W * (0.15 + q() * 0.7), h = H * (0.4 + q() * 0.6), cur = (q() - 0.5) * W * 0.35;
        g.strokeStyle = q() < 0.5 ? '#5fd060' : q() < 0.5 ? '#2f9a48' : '#86e070'; g.lineWidth = 2 + q() * 3;
        g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + cur * 0.3, H - h * 0.6, x + cur, H - h); g.stroke();
      }
    });
    const tFlor = tex(128, 128, (g, W, H) => {
      const q = rng(10);
      g.strokeStyle = '#2f8a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, H * 0.4); g.stroke();
      g.fillStyle = '#ffd21f'; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; g.beginPath(); g.ellipse(W / 2 + Math.cos(a) * 14, H * 0.32 + Math.sin(a) * 14, 12, 8, a, 0, 7); g.fill(); }
      g.fillStyle = '#ff9a00'; g.beginPath(); g.arc(W / 2, H * 0.32, 8, 0, 7); g.fill();
      void q;
    });
    const tam = s.tam ?? (flor ? 0.32 : 0.55);
    const a = new THREE.PlaneGeometry(tam, tam); a.translate(0, tam / 2, 0);
    const b = a.clone(); b.rotateY(Math.PI / 2);
    const geo = new THREE.BufferGeometry();
    const pa = [...a.attributes.position.array, ...b.attributes.position.array], ua = [...a.attributes.uv.array, ...b.attributes.uv.array];
    const ia = [...a.index.array, ...b.index.array.map((i) => i + 4)];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(ua, 2)); geo.setIndex(ia);
    geo.computeVertexNormals();
    const mat = flor
      ? new THREE.MeshStandardMaterial({ map: tFlor, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#6a5000', emissiveIntensity: s.brilho ?? 0.6, roughness: 0.8 })
      : new THREE.MeshStandardMaterial({ map: tGrama, alphaTest: 0.5, side: THREE.DoubleSide, color: s.cor ?? '#9fd9a0', roughness: 0.9 });
    const im = new THREE.InstancedMesh(geo, mat, n);
    const M = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pp = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < n * 4 && k < n; i++) {
      const z = Z[0] + r() * (Z[1] - Z[0]), lado = lados[Math.floor(r() * lados.length)];
      const d = dmin + Math.pow(r(), s.concentra ?? 1.6) * (dmax - dmin);
      const x = RELEVO.centro(z) + lado * (RELEVO.meia(z) + d);
      const y = RELEVO.altura(x, z), dx = RELEVO.altura(x + 0.2, z) - y, dz = RELEVO.altura(x, z + 0.2) - y;
      if (Math.hypot(dx, dz) / 0.2 > (s.inclinacao_max ?? 0.5) || y < 0.05) continue;
      e.set(0, r() * 6.28, 0); q4.setFromEuler(e); const f = 0.6 + r() * 0.9; sc.set(f, f * (0.7 + r() * 0.6), f);
      pp.set(x, y - 0.02, z); M.compose(pp, q4, sc); im.setMatrixAt(k++, M);
    }
    im.count = k; im.receiveShadow = true;
    return { obj: im, props: {} };
  },
};
