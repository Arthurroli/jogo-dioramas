// Teste "cutscene de PS2" v3 (Claude, 28/11/2026), a partir das referências do Arthur: céu cinza em redemoinho,
// igreja gótica branca com agulha, figuras de capuz e casaco preto longo, tudo em contra-plongée. Arte própria por código.
// Peças: ceu_tempestade · igreja_gotica · encapuzado · praca_ps2. Registradas no fim de objetos.js (só acréscimo).
import * as THREE from 'three';
import { rng, rad } from './util.js';

const cache = new Map();
function tex(chave, w, h, desenhar, rep = [1, 1]) {
  let base = cache.get(chave);
  if (!base) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; desenhar(cv.getContext('2d'), w, h);
    base = new THREE.CanvasTexture(cv); base.colorSpace = THREE.SRGBColorSpace; base.wrapS = base.wrapT = THREE.RepeatWrapping; base.anisotropy = 4;
    cache.set(chave, base);
  }
  const t = base.clone(); t.repeat.set(...rep); t.needsUpdate = true; return t;
}
const mat = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
function m(geo, material, x = 0, y = 0, z = 0, pai = null, sombra = true) {
  const k = new THREE.Mesh(geo, material); k.position.set(x, y, z); k.castShadow = sombra; k.receiveShadow = true; if (pai) pai.add(k); return k;
}
const caixa = (w, h, d, material, x, y, z, pai) => m(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z, pai);

// arco ogival (gótico) de largura w e altura total h, base em y=0
function ogiva(w, h, forma = new THREE.Shape()) {
  const r = w * 0.85, ya = h - Math.sqrt(r * r - (r - w / 2) ** 2);
  forma.moveTo(-w / 2, 0); forma.lineTo(-w / 2, ya);
  // lado esquerdo: arco de centro (cE, ya) de π até θ; lado direito: centro (cD, ya) de π−θ até 0 (encontram-se em x=0)
  const n = 8, cE = r - w / 2, cD = -cE, th = Math.acos(-cE / r);
  for (let i = 1; i <= n; i++) { const a = Math.PI - (i / n) * (Math.PI - th); forma.lineTo(cE + r * Math.cos(a), ya + r * Math.sin(a)); }
  for (let i = 1; i <= n; i++) { const a = (Math.PI - th) * (1 - i / n); forma.lineTo(cD + r * Math.cos(a), ya + r * Math.sin(a)); }
  forma.lineTo(w / 2, 0); forma.lineTo(-w / 2, 0);
  return forma;
}
function janela(pai, w, h, x, y, z, rotY, CORE, MOLD, prof = 0.12) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; pai.add(g);
  const mold = new THREE.Mesh(new THREE.ExtrudeGeometry(ogiva(w + 0.24, h + 0.18), { depth: prof, bevelEnabled: false }), MOLD); mold.position.z = -prof * 0.4; mold.castShadow = true; g.add(mold);
  const vid = new THREE.Mesh(new THREE.ShapeGeometry(ogiva(w, h)), CORE); vid.position.z = prof * 0.62; g.add(vid);
  // mainel e travessa
  const fer = mat({ color: '#c9c3cf' });
  m(new THREE.BoxGeometry(0.05, h * 0.9, 0.05), fer, 0, h * 0.45, prof * 0.68, g, false);
  m(new THREE.BoxGeometry(w, 0.05, 0.05), fer, 0, h * 0.62, prof * 0.68, g, false);
  return g;
}

const TEX = {
  ceu(g, w, h) { // listras ao longo dos meridianos → convergem no zênite (no topo da cúpula), como nas referências
    const r = rng(7);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#45484f'); gr.addColorStop(0.5, '#7a7d83'); gr.addColorStop(0.85, '#b9babd'); gr.addColorStop(1, '#d2d3d4');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h * 0.85, rr = 30 + r() * 90; const rg = g.createRadialGradient(x, y, 0, x, y, rr);
      const cl = r() > 0.5; rg.addColorStop(0, cl ? 'rgba(230,231,235,0.2)' : 'rgba(40,42,48,0.1)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 240; i++) {
      const x = r() * w, y0 = r() * h * 0.9, len = h * (0.15 + r() * 0.6), lw = 6 + r() * 26, claro = r() > 0.45;
      const lg = g.createLinearGradient(0, y0, 0, y0 + len);
      const c = (claro || r() > 0.5) ? `rgba(236,236,236,${0.04 + r() * 0.14})` : `rgba(38,40,46,${0.04 + r() * 0.16})`;
      lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, c); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.strokeStyle = lg; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y0);
      g.bezierCurveTo(x + (r() - 0.5) * 40, y0 + len * 0.3, x + (r() - 0.5) * 60 + 30, y0 + len * 0.7, x + 40 + (r() - 0.5) * 40, y0 + len); g.stroke();
    }
  },
  pedra_branca(g, w, h) { // reboco/pedra clara lilás com manchas leves e fiadas
    const r = rng(11); g.fillStyle = '#e7e1ea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.03 + r() * 0.06; g.fillStyle = r() > 0.5 ? '#b8afbf' : '#ffffff'; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 22, 3 + r() * 12, 0, 0, 7); g.fill(); }
    g.globalAlpha = 0.18; g.strokeStyle = '#a9a0b0'; g.lineWidth = 1;
    for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); const o = (y / 16) % 2 ? 0 : 16; for (let x = o; x < w; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } }
    g.globalAlpha = 0.12; g.fillStyle = '#7d7584'; for (let i = 0; i < 18; i++) { const x = r() * w; g.fillRect(x, h * 0.75, 2 + r() * 4, h * 0.25); }
    g.globalAlpha = 1;
  },
  telhado(g, w, h) { // ardósia cinza-lilás
    const r = rng(3); g.fillStyle = '#9b95a3'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) for (let x = ((y / 10) % 2) * 8; x < w; x += 16) { g.fillStyle = `rgba(${90 + r() * 40},${86 + r() * 36},${100 + r() * 36},0.6)`; g.fillRect(x + 1, y + 1, 14, 8); }
  },
  vitral(g, w, h) { // vidro escuro com reflexo cinza
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2c2a35'); gr.addColorStop(0.5, '#4a4855'); gr.addColorStop(1, '#1d1c24');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
  laje(g, w, h) { // praça de lajes cinza
    const r = rng(5); g.fillStyle = '#8d8b8c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = `rgb(${120 + r() * 30},${118 + r() * 28},${122 + r() * 28})`; g.fillRect(x + 1.5, y + 1.5, 29, 29); }
    for (let i = 0; i < 60; i++) { g.globalAlpha = 0.08; g.fillStyle = '#3a3a3e'; g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 18, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  },
  relogio(g, w, h) {
    g.fillStyle = '#d7d0db'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26232c'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.45, 0, 7); g.fill();
    g.fillStyle = '#e2dce5'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.38, 0, 7); g.fill();
    g.strokeStyle = '#26232c'; g.lineWidth = 3;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * w * 0.3); g.lineTo(w / 2 + Math.cos(a) * w * 0.36, h / 2 + Math.sin(a) * w * 0.36); g.stroke(); }
    g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2, h * 0.24); g.stroke(); g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w * 0.66, h * 0.58); g.stroke();
  },
};
const TX = (k, rep, w = 256, h = 256) => tex(k, w, h, TEX[k], rep);

export const PECAS_PS2_ORDEM = {
  /** Cúpula de céu de tempestade: listras convergindo no zênite e girando devagar (s.giro rad/s). */
  ceu_tempestade(ctx, s) {
    const g = new THREE.Group(), tx = TX('ceu', [3, 1], 1024, 512);
    const dom = new THREE.Mesh(new THREE.SphereGeometry(s.raio ?? 300, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2 + 0.15),
      new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false }));
    g.add(dom);
    return { obj: g, props: {}, tick: (t) => { dom.rotation.y = t * (s.giro ?? 0.012); } };
  },

  /** Praça de lajes (plano grande). s.tam */
  praca_ps2(ctx, s) {
    const T = s.tam ?? 200;
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(T, T), mat({ map: TX('laje', [T / 4, T / 4]), roughness: 0.95 }));
    chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true;
    return { obj: chao, props: {} };
  },

  /** Igreja gótica branca: nave com contrafortes e janelas ogivais, fachada com portal e rosácea, torre central com
   *  relógio, campanário e agulha alta com pináculos. Frente para +z, fachada em z=0. */
  igreja_gotica(ctx, s) {
    const g = new THREE.Group();
    const PEDRA = mat({ map: TX('pedra_branca', [2, 2]), roughness: 0.75, color: '#e6e0ea' }), PEDRAp = mat({ map: TX('pedra_branca', [1, 1]), roughness: 0.75 });
    const MOLD = mat({ color: '#f1edf3', roughness: 0.7 }), CORE = mat({ map: TX('vitral', [1, 1]), roughness: 0.3, metalness: 0.2 });
    const TELHA = mat({ map: TX('telhado', [4, 3]), roughness: 0.8 }), ESC = mat({ color: '#1b1a20', roughness: 0.9 });
    const W = 11, L = 26, H = 10;
    // nave
    caixa(W, H, L, PEDRA, 0, 0, -L / 2, g);
    caixa(W + 0.4, 0.4, L + 0.4, MOLD, 0, H, -L / 2, g); // cornija
    // telhado em duas águas (prisma)
    const tri = new THREE.Shape(); tri.moveTo(-W / 2 - 0.3, 0); tri.lineTo(0, 6.5); tri.lineTo(W / 2 + 0.3, 0); tri.lineTo(-W / 2 - 0.3, 0);
    const tel = m(new THREE.ExtrudeGeometry(tri, { depth: L, bevelEnabled: false }), TELHA, 0, H + 0.4, -L, g);
    // contrafortes e janelas laterais
    for (const lado of [-1, 1]) for (let i = 0; i < 6; i++) {
      const z = -3.2 - i * 4.0;
      caixa(0.9, H * 0.85, 1.0, PEDRA, lado * (W / 2 + 0.45), 0, z, g);
      const pin = m(new THREE.ConeGeometry(0.42, 2.0, 4), MOLD, lado * (W / 2 + 0.45), H * 0.85 + 1.0, z, g); pin.rotation.y = Math.PI / 4;
      if (i < 5) janela(g, 1.5, 4.6, lado * (W / 2 + 0.01), 3.2, z - 2.0, lado * Math.PI / 2, CORE, MOLD);
    }
    // fachada: frontão (empena) com pináculos
    const emp = new THREE.Shape(); emp.moveTo(-W / 2, 0); emp.lineTo(0, 7.2); emp.lineTo(W / 2, 0); emp.lineTo(-W / 2, 0);
    m(new THREE.ExtrudeGeometry(emp, { depth: 0.8, bevelEnabled: false }), PEDRAp, 0, H, -0.6, g);
    for (const x of [-W / 2, W / 2]) {
      caixa(1.3, H + 3.2, 1.3, PEDRA, x, 0, 0.15, g);
      const p = m(new THREE.ConeGeometry(0.75, 5.0, 4), MOLD, x, H + 3.2 + 2.5, 0.15, g); p.rotation.y = Math.PI / 4;
    }
    // portal ogival em degraus (3 arquivoltas) + porta escura
    for (let k = 0; k < 3; k++) {
      const a = new THREE.Mesh(new THREE.ExtrudeGeometry(ogiva(3.6 - k * 0.5, 6.0 - k * 0.55), { depth: 0.25, bevelEnabled: false }), k % 2 ? MOLD : PEDRAp);
      a.position.set(0, 0, 0.35 - k * 0.12); a.castShadow = true; g.add(a);
    }
    m(new THREE.ShapeGeometry(ogiva(2.1, 4.4)), ESC, 0, 0, 0.42, g, false);
    // rosácea
    const ros = m(new THREE.CylinderGeometry(1.7, 1.7, 0.3, 16), MOLD, 0, H - 1.2, 0.1, g); ros.rotation.x = Math.PI / 2;
    const ros2 = m(new THREE.CylinderGeometry(1.35, 1.35, 0.3, 16), CORE, 0, H - 1.2, 0.18, g, false); ros2.rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) { const r = m(new THREE.BoxGeometry(0.07, 2.6, 0.06), MOLD, 0, H - 1.2, 0.36, g, false); r.rotation.z = i * Math.PI / 8; }
    // janelas da fachada ladeando o portal
    for (const x of [-3.4, 3.4]) janela(g, 1.1, 3.4, x, 4.6, 0.02, 0, CORE, MOLD);
    // torre central sobre a fachada
    const TW = 4.6, ty0 = H + 3.0, TH = 9.5, tz = -1.6;
    caixa(TW, ty0 + TH, TW, PEDRA, 0, 0, tz, g);
    caixa(TW + 0.4, 0.35, TW + 0.4, MOLD, 0, ty0 + 2.4, tz, g);
    caixa(TW + 0.5, 0.45, TW + 0.5, MOLD, 0, ty0 + TH, tz, g);
    // relógio em 4 faces
    const RELO = mat({ map: TX('relogio', [1, 1], 128, 128), roughness: 0.6 });
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), RELO), a = i * Math.PI / 2;
      f.position.set(Math.sin(a) * (TW / 2 + 0.02), ty0 + 1.0, tz + Math.cos(a) * (TW / 2 + 0.02)); f.rotation.y = a; g.add(f);
      // campanário: 2 vãos ogivais por face
      for (const dx of [-0.8, 0.8]) {
        const v = new THREE.Group(); v.position.set(Math.sin(a) * (TW / 2 + 0.01) + Math.cos(a) * dx, ty0 + 3.6, tz + Math.cos(a) * (TW / 2 + 0.01) - Math.sin(a) * dx); v.rotation.y = a; g.add(v);
        v.add(new THREE.Mesh(new THREE.ShapeGeometry(ogiva(1.0, 4.4)), ESC));
        const mo = new THREE.Mesh(new THREE.ExtrudeGeometry(ogiva(1.25, 4.6), { depth: 0.1, bevelEnabled: false }), MOLD); mo.position.z = -0.06; v.add(mo);
      }
    }
    // pináculos nos cantos da torre e agulha
    const ay = ty0 + TH + 0.45;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      caixa(0.6, 1.4, 0.6, PEDRA, dx * TW / 2, ay, tz + dz * TW / 2, g);
      const p = m(new THREE.ConeGeometry(0.42, 3.2, 4), MOLD, dx * TW / 2, ay + 1.4 + 1.6, tz + dz * TW / 2, g); p.rotation.y = Math.PI / 4;
    }
    const ag = m(new THREE.ConeGeometry(TW * 0.58, s.agulha ?? 16, 8), mat({ map: TX('pedra_branca', [3, 4]), roughness: 0.7 }), 0, ay + (s.agulha ?? 16) / 2, tz, g);
    ag.rotation.y = Math.PI / 8;
    // lucarnas na base da agulha
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, lu = new THREE.Group(); lu.position.set(Math.sin(a) * 1.9, ay + 0.2, tz + Math.cos(a) * 1.9); lu.rotation.y = a; g.add(lu);
      lu.add(new THREE.Mesh(new THREE.ExtrudeGeometry(ogiva(1.0, 2.6), { depth: 0.5, bevelEnabled: false }), MOLD)); const e = new THREE.Mesh(new THREE.ShapeGeometry(ogiva(0.6, 1.9)), ESC); e.position.z = 0.51; lu.add(e); }
    // cruz no topo
    const topo = ay + (s.agulha ?? 16);
    caixa(0.14, 1.6, 0.14, MOLD, 0, topo - 0.2, tz, g); caixa(0.8, 0.14, 0.14, MOLD, 0, topo + 0.8, tz, g);
    // escadaria larga na frente (degraus baixos)
    for (let i = 0; i < 3; i++) caixa(W + 2 - i * 0.6, 0.18, 2.4 - i * 0.6, PEDRAp, 0, i * 0.18, 1.6 - i * 0.3, g);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { obj: g, props: {} };
  },

  /** Figura de capuz e casaco preto longo (arte própria, low-poly): barra larga até o chão, mangas, capuz com
   *  interior escuro, zíper prateado e dois cordões com ponteiras. s.altura (padrão 1.85), s.seed (respiração),
   *  s.olhar (graus: inclinação do capuz), s.cor. Anda deslizando com leve balanço via props x/z se quiser. */
  encapuzado(ctx, s) {
    const g = new THREE.Group(), r = rng(s.seed ?? 1), A = s.altura ?? 1.85, k = A / 1.85;
    const PRETO = mat({ color: s.cor ?? '#17161b', roughness: 0.45, metalness: 0.05, flatShading: !!s.facetado });
    const DENTRO = new THREE.MeshBasicMaterial({ color: '#030304' }), PRATA = mat({ color: '#d9dade', roughness: 0.25, metalness: 0.85 });
    const corpo = new THREE.Group(); corpo.scale.setScalar(k); g.add(corpo);
    // barra do casaco: tronco de cone de 10 lados, aberto embaixo
    const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.46, 1.18, 10, 3, true), PRETO); barra.position.y = 0.59; barra.scale.z = 0.72;
    const pb = barra.geometry.attributes.position; for (let i = 0; i < pb.count; i++) if (pb.getY(i) < -0.5) pb.setY(i, pb.getY(i) + (r() - 0.5) * 0.06);
    barra.geometry.computeVertexNormals(); barra.material = PRETO.clone(); barra.material.side = THREE.DoubleSide; corpo.add(barra);
    // tronco
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 10), PRETO); tronco.position.y = 1.39; tronco.scale.z = 0.66; corpo.add(tronco);
    const peito = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), PRETO); peito.position.y = 1.58; peito.scale.set(1.15, 0.35, 0.7); corpo.add(peito);
    // mangas pendendo, punhos largos
    for (const lado of [-1, 1]) {
      const br = new THREE.Group(); br.position.set(lado * 0.27, 1.56, 0); br.rotation.z = lado * rad(9); corpo.add(br);
      const ma = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 0.68, 8), PRETO); ma.position.y = -0.34; br.add(ma);
      const mao = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat({ color: '#0c0c0e' })); mao.position.y = -0.7; br.add(mao);
      g.userData['braco' + lado] = br;
    }
    // capuz: casca + bico + interior escuro
    const cab = new THREE.Group(); cab.position.y = 1.62; corpo.add(cab);
    const casca = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, Math.PI * 0.72, Math.PI * 1.56), PRETO.clone()); casca.material.side = THREE.DoubleSide;
    casca.position.set(0, 0.16, -0.015); casca.scale.set(1, 1.18, 1.12); cab.add(casca);
    const fundo = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), DENTRO); fundo.position.set(0, 0.15, -0.03); fundo.scale.set(0.95, 1.15, 1.0); cab.add(fundo);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 6), PRETO); bico.position.set(0, 0.33, -0.06); bico.rotation.x = rad(-28); cab.add(bico);
    const aba = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.028, 5, 12), PRETO); aba.position.set(0, 0.15, 0.13); aba.scale.set(0.95, 1.3, 1); cab.add(aba);
    const gola = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 10), PRETO); gola.position.set(0, 0.0, 0.0); gola.rotation.x = Math.PI / 2; gola.scale.y = 0.75; cab.add(gola);
    // zíper central
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.55, 0.02), PRATA); zip.position.set(0, 0.86, 0.0); corpo.add(zip);
    // posiciona o zíper rente à frente (frente do cone varia com a altura): inclinado conforme o cone
    zip.position.z = 0.17; zip.rotation.x = rad(-6.5);
    const puxador = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.02), PRATA); puxador.position.set(0, 1.55, 0.19); corpo.add(puxador);
    // cordões com ponteiras + corrente no peito
    for (const lado of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 4), PRATA); c.position.set(lado * 0.09, 1.42, 0.2); c.rotation.z = lado * rad(4); corpo.add(c);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.09, 5), PRATA); p.position.set(lado * 0.105, 1.18, 0.205); corpo.add(p);
      for (let i = 0; i < 5; i++) { const elo = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 4, 6), PRATA); const u = i / 4; elo.position.set(lado * (0.06 + u * 0.12), 1.56 - Math.sin(u * Math.PI) * 0.06 - u * 0.02, 0.2); corpo.add(elo); }
    }
    corpo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const fase = r() * 6, inclina = rad(s.olhar ?? 0);
    return {
      obj: g, props: {},
      tick: (t) => {
        const b = Math.sin(t * 1.3 + fase);
        corpo.scale.y = k * (1 + b * 0.004); cab.rotation.x = inclina + b * 0.012; cab.rotation.y = Math.sin(t * 0.35 + fase) * 0.05;
        g.userData.braco1.rotation.x = b * 0.015; g.userData['braco-1'].rotation.x = -b * 0.015;
        barra.rotation.y = Math.sin(t * 0.9 + fase) * 0.02;
      },
    };
  },
};
