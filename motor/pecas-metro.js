// Passagem de metrô no subsolo (Claude, 04/12/2026): reconstrução de referência (curta MiniDV em Three.js do X).
// Tudo procedural e próprio: azulejo retangular brilhante com rejunte e sujeira (cor + rugosidade + relevo em canvas),
// placas retroiluminadas em português, faixa tátil, alarme vermelho, placa verde de saída, porta de enrolar, porta de serviço.
// Peças "met_*". Corredor ao longo de -z; piso em y=0; x de -largura/2 a +largura/2.
// met_corredor · met_placa · met_saida · met_alarme · met_cartaz · met_porta · met_enrolar · met_faixa
import * as THREE from 'three';
import { rng } from './util.js';
import { material } from './materiais.js';

const rad = (g) => (g * Math.PI) / 180;
const M = (geo, mat, x, y, z, pai, sombra = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function tex(cv, rep = [1, 1], cor = true) {
  const t = new THREE.CanvasTexture(cv); if (cor) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// ---- azulejo de metrô: 3 mapas do mesmo desenho (cor, rugosidade, relevo). Cobre 1,3 m × altura da parede. ----
const cacheAz = new Map();
function azulejo(s, A) {
  const k = JSON.stringify([s.cor, s.seed, A]); if (cacheAz.has(k)) return cacheAz.get(k);
  const W = 1024, H = Math.round(1024 * A / 1.3), r = rng(s.seed ?? 5);
  const [cc, c] = canvas(W, H), [cr, gr] = canvas(W, H), [cb, gb] = canvas(W, H);
  const base = new THREE.Color(s.cor ?? '#6c7a4a'), hsl = {}; base.getHSL(hsl);
  const colunas = 6, linhas = Math.round(A / 0.1), tw = W / colunas, th = H / linhas, rej = Math.max(2, W / 260);
  c.fillStyle = '#1d1f19'; c.fillRect(0, 0, W, H);                     // rejunte escuro
  gr.fillStyle = '#e6e6e6'; gr.fillRect(0, 0, W, H);                   // rejunte áspero
  gb.fillStyle = '#202020'; gb.fillRect(0, 0, W, H);                   // rejunte fundo
  for (let j = 0; j < linhas; j++) {
    const off = (j % 2) * tw / 2, y = j * th;
    for (let i = -1; i <= colunas; i++) {
      const x = i * tw + off, v = r();
      const l = hsl.l * (0.78 + r() * 0.42) * (v < 0.06 ? 0.75 : 1), h = hsl.h + (r() - 0.5) * 0.035, sat = hsl.s * (0.8 + r() * 0.35);
      const col = new THREE.Color().setHSL(h, sat, l);
      // barriga do azulejo: mais claro no meio, borda biselada
      const g = c.createLinearGradient(0, y, 0, y + th);
      g.addColorStop(0, `#${col.clone().offsetHSL(0, 0, 0.06).getHexString()}`); g.addColorStop(0.5, `#${col.getHexString()}`);
      g.addColorStop(1, `#${col.clone().offsetHSL(0, 0, -0.07).getHexString()}`);
      c.fillStyle = g; c.fillRect(x + rej, y + rej, tw - 2 * rej, th - 2 * rej);
      const ru = 40 + r() * 50; gr.fillStyle = `rgb(${ru},${ru},${ru})`; gr.fillRect(x + rej, y + rej, tw - 2 * rej, th - 2 * rej);
      const bg = c.createLinearGradient(0, y, 0, y + th);                // relevo: bisel
      bg.addColorStop(0, '#8a8a8a'); bg.addColorStop(0.12, '#d8d8d8'); bg.addColorStop(0.88, '#d8d8d8'); bg.addColorStop(1, '#8a8a8a');
      gb.fillStyle = bg; gb.fillRect(x + rej, y + rej, tw - 2 * rej, th - 2 * rej);
      if (v > 0.985) {                                                   // azulejo trincado
        c.strokeStyle = 'rgba(15,15,10,0.8)'; c.lineWidth = 1.5; c.beginPath(); let px = x + r() * tw, py = y;
        c.moveTo(px, py); for (let q = 0; q < 4; q++) { px += (r() - 0.5) * tw * 0.4; py += th / 4; c.lineTo(px, py); } c.stroke();
        gb.strokeStyle = '#000'; gb.lineWidth = 2; gb.stroke();
      }
    }
  }
  // sujeira: barra escura embaixo, escorridos de água, manchas de umidade (matam o brilho)
  const pe = c.createLinearGradient(0, H * 0.62, 0, H); pe.addColorStop(0, 'rgba(25,22,12,0)'); pe.addColorStop(1, 'rgba(25,22,12,0.55)');
  c.fillStyle = pe; c.fillRect(0, 0, W, H);
  const pr = gr.createLinearGradient(0, H * 0.7, 0, H); pr.addColorStop(0, 'rgba(255,255,255,0)'); pr.addColorStop(1, 'rgba(255,255,255,0.35)');
  gr.fillStyle = pr; gr.fillRect(0, 0, W, H);
  for (let q = 0; q < 9; q++) {
    const x = r() * W, y0 = r() * H * 0.4, w = 3 + r() * 14, comp = H * (0.2 + r() * 0.5);
    const e = c.createLinearGradient(0, y0, 0, y0 + comp); e.addColorStop(0, 'rgba(30,26,14,0.35)'); e.addColorStop(1, 'rgba(30,26,14,0)');
    c.fillStyle = e; c.fillRect(x, y0, w, comp); gr.fillStyle = 'rgba(255,255,255,0.12)'; gr.fillRect(x, y0, w, comp * 0.6);
  }
  for (let q = 0; q < 5; q++) {
    const x = r() * W, y = H * (0.2 + r() * 0.7), R = 30 + r() * 120, m = c.createRadialGradient(x, y, 0, x, y, R);
    m.addColorStop(0, 'rgba(40,34,18,0.32)'); m.addColorStop(1, 'rgba(40,34,18,0)'); c.fillStyle = m; c.fillRect(0, 0, W, H);
  }
  const out = { cor: tex(cc), rug: tex(cr, [1, 1], false), rel: tex(cb, [1, 1], false) }; cacheAz.set(k, out); return out;
}

function parede(az, comp, A, metal = 0, s_bump = 2.2) {
  const t = (m) => { const c = m.clone(); c.repeat.set(comp / 1.3, 1); c.needsUpdate = true; return c; };
  return new THREE.MeshStandardMaterial({ map: t(az.cor), roughnessMap: t(az.rug), roughness: 1, bumpMap: t(az.rel), bumpScale: s_bump, metalness: metal });
}

// ---- texto em canvas (placas e cartazes) ----
function seta(c, x, y, s, dir) {
  c.save(); c.translate(x, y); c.rotate({ cima: -Math.PI / 2, dir: 0, esq: Math.PI, baixo: Math.PI / 2 }[dir] ?? 0);
  c.beginPath(); c.moveTo(-s * 0.5, -s * 0.12); c.lineTo(s * 0.1, -s * 0.12); c.lineTo(s * 0.1, -s * 0.38); c.lineTo(s * 0.55, 0);
  c.lineTo(s * 0.1, s * 0.38); c.lineTo(s * 0.1, s * 0.12); c.lineTo(-s * 0.5, s * 0.12); c.closePath(); c.fill(); c.restore();
}
function placaTex(s, W, H) {
  const [cv, c] = canvas(W, H);
  c.fillStyle = s.fundo ?? '#f1c21b'; c.fillRect(0, 0, W, H);
  const v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(255,255,255,0.12)'); v.addColorStop(1, 'rgba(60,40,0,0.18)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  c.fillStyle = s.tinta ?? '#15130c'; const temSub = !!s.sub;
  let x = H * 0.18;
  if (s.seta) { seta(c, x + H * 0.32, H * (temSub ? 0.42 : 0.5), H * 0.62, s.seta); x += H * 0.8; }
  c.textBaseline = 'middle'; let fs = Math.round(H * (temSub ? 0.5 : 0.6));
  const cabe = (tam) => { c.font = `bold ${tam}px Arial, Helvetica, sans-serif`; return c.measureText(s.texto ?? 'B4').width <= W - x - H * 0.18; };
  while (fs > 8 && !cabe(fs)) fs -= 2;                                   // texto sempre inteiro na placa
  c.fillText(s.texto ?? 'B4', x, H * (temSub ? 0.4 : 0.52));
  if (temSub) { c.font = `${Math.round(H * 0.2)}px Arial, sans-serif`; c.fillText(s.sub, x + 4, H * 0.8); }
  const r = rng(s.seed ?? 3); for (let q = 0; q < 400; q++) { c.fillStyle = `rgba(40,30,0,${r() * 0.08})`; c.fillRect(r() * W, r() * H, 2 + r() * 6, 2 + r() * 6); }
  return tex(cv);
}

export const PECAS_METRO = {
  /** Corredor de azulejo: paredes, teto de concreto com canos, piso de concreto, fundo com vão (porta de enrolar).
   *  s.largura, s.altura, s.z0 (início, atrás da câmera), s.z1 (fundo), s.cor (azulejo), s.vao [largura, altura] no fundo. */
  met_corredor(ctx, s) {
    const g = new THREE.Group(), L = s.largura ?? 3.2, A = s.altura ?? 2.6, z0 = s.z0 ?? 4, z1 = s.z1 ?? -26, comp = z0 - z1, zc = (z0 + z1) / 2;
    const az = azulejo(s, A), pe = parede(az, comp, A);
    M(new THREE.PlaneGeometry(comp, A), pe, -L / 2, A / 2, zc, g).rotation.y = rad(90);
    M(new THREE.PlaneGeometry(comp, A), pe, L / 2, A / 2, zc, g).rotation.y = rad(-90);
    const piso = material({ tex: 'concreto', cor: s.piso ?? '#4a4b46', rep: [L / 2, comp / 2], rough: 0.7 });
    M(new THREE.PlaneGeometry(L, comp), piso, 0, 0, zc, g).rotation.x = rad(-90);
    const teto = material({ tex: 'concreto', cor: '#3a3b37', rep: [L / 2, comp / 2], rough: 0.95 });
    M(new THREE.PlaneGeometry(L, comp), teto, 0, A, zc, g).rotation.x = rad(90);
    // vigas de concreto a cada 4 m (quebram o teto como na referência)
    const viga = material({ tex: 'concreto', cor: '#45463f', rough: 0.95 });
    for (let z = z0 - 2; z > z1; z -= 4) M(box(L, 0.22, 0.35), viga, 0, A - 0.11, z, g);
    // canos no teto, lado direito
    const cano = material({ cor: '#3b3f3a', rough: 0.55, metal: 0.4 });
    for (const [x, r] of [[L / 2 - 0.18, 0.06], [L / 2 - 0.36, 0.04]]) M(new THREE.CylinderGeometry(r, r, comp, 12), cano, x, A - 0.3 - r, zc, g).rotation.x = rad(90);
    // rodapé de cimento
    const rod = material({ tex: 'concreto', cor: '#2c2d28', rough: 0.9 });
    for (const x of [-L / 2 + 0.02, L / 2 - 0.02]) M(box(0.04, 0.12, comp), rod, x, 0.06, zc, g);
    // fundo com vão e parede de trás
    const [vl, va] = s.vao ?? [2.4, 2.2];
    const lado = (L - vl) / 2;
    for (const sx of [-1, 1]) { const m = parede(az, lado, A); M(new THREE.PlaneGeometry(lado, A), m, sx * (vl / 2 + lado / 2), A / 2, z1, g); }
    const lint = new THREE.PlaneGeometry(vl, A - va), uv = lint.attributes.uv;            // UV só da faixa de cima (azulejo sem esticar)
    for (let i = 0; i < uv.count; i++) uv.setY(i, va / A + uv.getY(i) * (A - va) / A);
    const pl = parede(az, vl, A); M(lint, pl, 0, va + (A - va) / 2, z1, g);
    M(new THREE.PlaneGeometry(L, A), parede(az, L, A), 0, A / 2, z0, g).rotation.y = rad(180);
    return { obj: g, props: {} };
  },

  /** Faixa tátil amarela no piso: s.x, s.z0, s.z1, s.largura. */
  met_faixa(ctx, s) {
    const g = new THREE.Group(), z0 = s.z0 ?? 4, z1 = s.z1 ?? -26, comp = z0 - z1, w = s.largura ?? 0.3;
    const [cv, c] = canvas(128, 128); c.fillStyle = '#c9a21c'; c.fillRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(0,0,0,0.35)'; for (const x of [20, 52, 84, 116]) c.fillRect(x - 3, 0, 6, 128);   // ranhuras
    const t = tex(cv, [1, comp / 0.3]);
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
    M(new THREE.PlaneGeometry(w, comp), m, s.x ?? -0.55, 0.004, (z0 + z1) / 2, g, false).rotation.x = rad(-90);
    return { obj: g, props: {} };
  },

  /** Placa retroiluminada (caixa de luz): s.texto, s.sub, s.seta ('cima'|'dir'|'esq'), s.largura, s.altura, s.pendurada (fio até o teto),
   *  s.fundo, s.intensidade, s.luz_cor. props: luz (0..1). */
  met_placa(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 1.1, h = s.altura ?? 0.28;
    const face = placaTex(s, 1024, Math.round(1024 * h / w));
    const mf = new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.4 });
    M(box(w + 0.04, h + 0.04, 0.1), material({ cor: '#1e1f1c', rough: 0.5, metal: 0.4 }), 0, 0, 0, g);
    M(new THREE.PlaneGeometry(w, h), mf, 0, 0, 0.051, g, false);
    if (s.dupla) M(new THREE.PlaneGeometry(w, h), mf, 0, 0, -0.051, g, false).rotation.y = Math.PI;
    if (s.pendurada) for (const sx of [-1, 1]) M(box(0.012, s.pendurada, 0.012), material({ cor: '#111' }), sx * w * 0.4, h / 2 + s.pendurada / 2, 0, g, false);
    const L = new THREE.PointLight(s.luz_cor ?? '#ffcf5a', 0, s.distancia ?? 3.5, 2); L.position.set(0, -h * 0.3, 0.35); g.add(L);
    const I = (s.intensidade ?? 1.2) * ctx.multLuz, B = s.brilho ?? 1.1; let luz = s.luz ?? 1;
    return { obj: g, props: { luz: (v) => (luz = v) }, tick: () => { mf.emissiveIntensity = B * luz; L.intensity = I * luz; } };
  },

  /** Placa verde de saída de emergência: pictograma próprio (porta + seta) + "SAÍDA". Luz verde. props: luz. */
  met_saida(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.5, h = s.altura ?? 0.2;
    const [cv, c] = canvas(512, Math.round(512 * h / w)), H = cv.height;
    c.fillStyle = '#0d8a4a'; c.fillRect(0, 0, 512, H); c.fillStyle = '#eafff2';
    c.fillRect(24, H * 0.18, H * 0.5, H * 0.64); c.fillStyle = '#0d8a4a'; c.fillRect(24 + H * 0.08, H * 0.26, H * 0.34, H * 0.56);
    c.fillStyle = '#eafff2'; seta(c, 24 + H * 0.95, H * 0.5, H * 0.5, s.seta ?? 'esq');
    let fs = Math.round(H * 0.5); c.textBaseline = 'middle';
    do { c.font = `bold ${fs}px Arial, sans-serif`; fs -= 2; } while (fs > 8 && c.measureText('SAÍDA').width > 512 - (24 + H * 1.35) - 16);
    c.fillText('SAÍDA', 24 + H * 1.35, H * 0.53);
    const t = tex(cv), mf = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.4 });
    M(box(w + 0.03, h + 0.03, 0.06), material({ cor: '#d8d8d0', rough: 0.5 }), 0, 0, 0, g);
    M(new THREE.PlaneGeometry(w, h), mf, 0, 0, 0.031, g, false);
    const L = new THREE.PointLight(s.luz_cor ?? '#2bff7e', 0, s.distancia ?? 7, 1.6); L.position.set(0, -0.2, 0.3); g.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.003; }
    const I = (s.intensidade ?? 2) * ctx.multLuz, B = s.brilho ?? 1.6; let luz = s.luz ?? 1;
    return { obj: g, props: { luz: (v) => (luz = v) }, tick: () => { mf.emissiveIntensity = B * Math.max(luz, 0.25); L.intensity = I * luz; } };
  },

  /** Alarme vermelho de parede (sirene redonda + caixa de hidrante). props: luz (0..1), pulso (0..1: gira/pisca). */
  met_alarme(ctx, s) {
    const g = new THREE.Group();
    const vm = new THREE.MeshStandardMaterial({ color: '#5a0a08', emissive: '#ff2a1a', emissiveIntensity: 0, roughness: 0.3 });
    M(box(0.22, 0.22, 0.08), material({ cor: '#7a1410', rough: 0.5 }), 0, 0, 0.04, g);
    const lente = M(new THREE.SphereGeometry(0.075, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), vm, 0, 0, 0.08, g, false); lente.rotation.x = rad(90);
    if (s.caixa !== false) {
      M(box(0.5, 0.6, 0.14), material({ cor: '#8e1712', rough: 0.45, metal: 0.2 }), 0, -0.55, 0.07, g);
      M(box(0.42, 0.06, 0.01), material({ cor: '#e8e2d0' }), 0, -0.42, 0.145, g, false);
    }
    const L = new THREE.PointLight('#ff2d1c', 0, s.distancia ?? 5, 1.8); L.position.set(0, 0, 0.3); g.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.003; }
    const I = (s.intensidade ?? 2.5) * ctx.multLuz; let luz = s.luz ?? 0, pulso = s.pulso ?? 0;
    return { obj: g, props: { luz: (v) => (luz = v), pulso: (v) => (pulso = v) },
      tick: (t) => { const p = pulso > 0 ? 1 - pulso * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * (s.freq ?? 0.9))) : 1; vm.emissiveIntensity = 4 * luz * p + 0.15; L.intensity = I * luz * p; } };
  },

  /** Cartaz na parede, arte própria: s.arte 'olho' | 'aviso' | 'linha'. s.largura, s.altura, s.seed. */
  met_cartaz(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.6, h = s.altura ?? 0.85, r = rng(s.seed ?? 11);
    const [cv, c] = canvas(512, Math.round(512 * h / w)), H = cv.height, W = 512;
    if (s.arte === 'olho') {
      c.fillStyle = '#d9d4c4'; c.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.42, rx = W * 0.4, ry = H * 0.14;
      c.fillStyle = '#efe9dc'; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.fill();
      const ir = c.createRadialGradient(cx, cy, 2, cx, cy, ry * 0.95); ir.addColorStop(0, '#050505'); ir.addColorStop(0.32, '#0a0a0a'); ir.addColorStop(0.36, '#5b4a35'); ir.addColorStop(0.95, '#2b2116'); ir.addColorStop(1, '#111');
      c.fillStyle = ir; c.beginPath(); c.arc(cx, cy, ry * 0.95, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(cx - ry * 0.3, cy - ry * 0.35, ry * 0.12, 0, 7); c.fill();
      c.strokeStyle = '#2a2620'; c.lineWidth = 6; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.stroke();
      c.fillStyle = '#2a2620'; c.font = `bold ${H * 0.06}px Arial`; c.textAlign = 'center'; c.fillText('ESTAMOS VENDO VOCÊ', cx, H * 0.75);
      c.font = `${H * 0.03}px Arial`; c.fillText('circuito de câmeras 24 horas', cx, H * 0.81);
    } else {
      c.fillStyle = '#e7e3d6'; c.fillRect(0, 0, W, H); c.fillStyle = '#1b2a44'; c.fillRect(0, 0, W, H * 0.16);
      c.fillStyle = '#f3efe2'; c.font = `bold ${H * 0.07}px Arial`; c.fillText(s.titulo ?? 'AVISO', 24, H * 0.1);
      c.fillStyle = '#2a2a2a'; c.font = `bold ${H * 0.045}px Arial`; c.fillText(s.linha ?? 'Passagem noturna', 24, H * 0.24);
      for (let q = 0; q < 9; q++) { const y = H * (0.31 + q * 0.065); c.fillRect(24, y, 10, 10); c.fillStyle = '#6a6a66'; c.fillRect(48, y, W * (0.5 + r() * 0.38), 8); c.fillRect(48, y + 16, W * (0.3 + r() * 0.4), 8); c.fillStyle = '#2a2a2a'; }
    }
    for (let q = 0; q < 900; q++) { c.fillStyle = `rgba(60,50,30,${r() * 0.07})`; c.fillRect(r() * W, r() * H, 3, 3); }
    const sj = c.createLinearGradient(0, H * 0.6, 0, H); sj.addColorStop(0, 'rgba(70,55,25,0)'); sj.addColorStop(1, 'rgba(70,55,25,0.3)'); c.fillStyle = sj; c.fillRect(0, 0, W, H);
    M(box(w + 0.05, h + 0.05, 0.03), material({ cor: '#20211d', rough: 0.4, metal: 0.5 }), 0, 0, 0.015, g);
    M(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(cv), roughness: 0.25 }), 0, 0, 0.032, g, false);  // atrás de acrílico: brilha
    return { obj: g, props: {} };
  },

  /** Porta de serviço de aço pintado, com batente e plaqueta. Origem no piso, frente +z. */
  met_porta(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.9, h = s.altura ?? 2.05;
    const aco = material({ cor: s.cor ?? '#5d625e', rough: 0.55, metal: 0.35 });
    M(box(w + 0.12, h + 0.06, 0.05), material({ cor: '#2b2d2a', rough: 0.5, metal: 0.4 }), 0, (h + 0.06) / 2, 0.01, g);
    M(box(w, h, 0.04), aco, 0, h / 2, 0.03, g);
    M(box(0.04, 0.16, 0.04), material({ cor: '#b9b6ad', metal: 0.8, rough: 0.3 }), w / 2 - 0.1, h * 0.48, 0.07, g);
    M(box(0.3, 0.1, 0.01), material({ cor: '#d4cfc0' }), 0, h * 0.78, 0.055, g, false);
    M(box(w * 0.6, 0.18, 0.01), material({ cor: '#2a2c29', rough: 0.8 }), 0, 0.25, 0.055, g, false);   // grade de ventilação
    return { obj: g, props: {} };
  },

  /** Porta de enrolar (aço corrugado, gasto) com faixa de luz por baixo. s.largura, s.altura, s.abertura (0..1). */
  met_enrolar(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 2.4, h = s.altura ?? 2.2, r = rng(s.seed ?? 8);
    const [cv, c] = canvas(256, 1024), [cb, gb] = canvas(256, 1024);
    for (let y = 0; y < 1024; y += 16) {
      const gg = c.createLinearGradient(0, y, 0, y + 16); gg.addColorStop(0, '#4b3a30'); gg.addColorStop(0.5, '#6a5546'); gg.addColorStop(1, '#2c221c');
      c.fillStyle = gg; c.fillRect(0, y, 256, 16);
      const bb = gb.createLinearGradient(0, y, 0, y + 16); bb.addColorStop(0, '#202020'); bb.addColorStop(0.5, '#e0e0e0'); bb.addColorStop(1, '#202020'); gb.fillStyle = bb; gb.fillRect(0, y, 256, 16);
    }
    for (let q = 0; q < 160; q++) { c.fillStyle = `rgba(${90 + r() * 60},${40 + r() * 30},20,${r() * 0.35})`; const x = r() * 256, y = r() * 1024; c.fillRect(x, y, 2 + r() * 10, 6 + r() * 60); }
    const t = tex(cv, [w / 1.2, h / 2.2]), tb = tex(cb, [w / 1.2, h / 2.2], false);
    const fol = M(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, bumpMap: tb, bumpScale: 3, roughness: 0.55, metalness: 0.45 }), 0, h / 2, 0.02, g);
    M(box(w + 0.1, 0.32, 0.3), material({ cor: '#2a2420', rough: 0.6, metal: 0.4 }), 0, h + 0.16, 0.12, g);    // caixa do rolo
    for (const sx of [-1, 1]) M(box(0.06, h, 0.08), material({ cor: '#2a2420', metal: 0.5, rough: 0.5 }), sx * (w / 2 + 0.03), h / 2, 0.04, g);
    const ab = s.abertura ?? 0; fol.scale.y = 1 - ab * 0.9; fol.position.y = h - (h * fol.scale.y) / 2;
    return { obj: g, props: {} };
  },
};
