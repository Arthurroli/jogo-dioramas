// Biblioteca de objetos paramétricos. Cada criador recebe (ctx, spec) e devolve uma ENTIDADE:
//   { obj: Object3D, props: { nome: (v, vAnterior) => {} }, tick: (t) => {}, alvos: { nome: Object3D } }
// props são animadas pela linha do tempo (acoes.js); tick roda todo quadro (vento, chama, estática de TV).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { material, canvasTex, aplicarSnap, estiloMateriais } from './materiais.js';
import { uvMetricasCaixa, mascararAcabamento } from './acabamento.js';
import { modelo as modeloBaixado } from './recursos.js';
import { rad, ruido, ruidoF, rng, clamp, spline } from './util.js';
import { crt } from './crt.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export function malha(geo, mat, x = 0, y = 0, z = 0, pai = null, sombra = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; if (pai) pai.add(m); return m;
}
const METAL = () => material({ cor: '#8d8270', rough: 0.35, metal: 0.85 });

export const OBJETOS = {
  /** Monitor CRT com tela de fórum/documento/lista em canvas (motor/crt.js). */
  crt,
  /** Porta com batente, folha articulada e maçaneta de alavanca nos dois lados. */
  porta(ctx, s) {
    const w = s.largura ?? 0.86, h = s.altura ?? 2.05, e = s.espessura ?? 0.04, parede = s.esp_parede ?? 0.14;
    const g = new THREE.Group();
    const bat = material({ cor: s.cor_batente ?? '#2c241c', rough: 0.7 });
    malha(box(0.07, h + 0.07, parede + 0.02), bat, -w / 2 - 0.035, (h + 0.07) / 2, 0, g);
    malha(box(0.07, h + 0.07, parede + 0.02), bat, w / 2 + 0.035, (h + 0.07) / 2, 0, g);
    malha(box(w + 0.14, 0.07, parede + 0.02), bat, 0, h + 0.035, 0, g);
    const piv = new THREE.Group(); piv.position.set(-w / 2, 0, 0); g.add(piv);
    const folha = malha(box(w - 0.006, h - 0.03, e), material({ tex: 'porta', cor: s.cor ?? '#3a2c20', seed: s.seed ?? 11 }), w / 2, h / 2 + 0.025, 0, piv);
    const mac = [];
    for (const lado of [1, -1]) {
      const p = new THREE.Group(); p.position.set(w - 0.075, 1.0, lado * (e / 2 + 0.012)); piv.add(p);
      const ros = malha(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 16), METAL(), 0, 0, 0, p); ros.rotation.x = Math.PI / 2;
      const alav = new THREE.Group(); alav.position.z = lado * 0.02; p.add(alav);
      malha(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 10), METAL(), 0, 0, 0, alav).rotation.x = Math.PI / 2;
      malha(box(0.12, 0.018, 0.02), METAL(), -0.055, 0, lado * 0.017, alav);
      mac.push(alav);
    }
    const sentido = s.abre_para === 'fora' ? 1 : -1;
    let ab = s.abertura ?? 0, gir = 0, tre = 0, tAtual = 0;
    const aplicar = () => {
      piv.rotation.y = sentido * rad(95) * ab;
      const j = tre * 0.06 * ruido(tAtual * 38, 3);
      for (const a of mac) a.rotation.z = rad(40) * gir + j;
    };
    aplicar();
    return {
      obj: g, alvos: { macaneta: mac[0].parent, macaneta_fora: mac[1].parent, folha },
      props: { abertura: (v) => { ab = v; aplicar(); }, macaneta: (v) => { gir = v; aplicar(); }, tremor: (v) => { tre = v; aplicar(); } },
      tick: (t) => { tAtual = t; aplicar(); },
    };
  },

  /** Janela com vidro, divisórias e um "lá fora" noturno com árvores que balançam (e chuva opcional). */
  janela(ctx, s) {
    const w = s.largura ?? 1.0, h = s.altura ?? 1.2, parede = s.esp_parede ?? 0.14;
    const g = new THREE.Group(), bat = material({ cor: '#3a3a36', rough: 0.6 });
    malha(box(w + 0.08, 0.05, parede + 0.08), bat, 0, -0.02, 0.03, g);
    malha(box(w + 0.08, 0.05, parede), bat, 0, h + 0.02, 0, g);
    malha(box(0.05, h, parede), bat, -w / 2, h / 2, 0, g); malha(box(0.05, h, parede), bat, w / 2, h / 2, 0, g);
    malha(box(0.035, h, 0.04), bat, 0, h / 2, 0, g, false); malha(box(w, 0.035, 0.04), bat, 0, h * 0.55, 0, g, false);
    const vidro = malha(new THREE.PlaneGeometry(w, h), material({ cor: '#0d1622', rough: 0.08, metal: 0.3, transparente: true, opacidade: 0.28 }), 0, h / 2, 0, g, false);
    vidro.castShadow = false;
    // lá fora: céu (sem luz) + árvores em cartões
    const fora = new THREE.Group(); fora.position.z = -1.6; g.add(fora);
    const ceu = canvasTex('ceu-noite', (gg, N) => { const gd = gg.createLinearGradient(0, 0, 0, N); gd.addColorStop(0, '#0e1624'); gd.addColorStop(0.7, '#1d2a3c'); gd.addColorStop(1, '#2a3648'); gg.fillStyle = gd; gg.fillRect(0, 0, N, N); const r = rng(4); for (let i = 0; i < 60; i++) { gg.fillStyle = `rgba(200,210,230,${r() * 0.5})`; gg.fillRect(r() * N, r() * N * 0.6, 1.5, 1.5); } });
    const mc = new THREE.MeshBasicMaterial({ map: ceu, color: new THREE.Color(s.brilho_ceu ?? 0.55, s.brilho_ceu ?? 0.55, s.brilho_ceu ?? 0.6) });
    malha(new THREE.PlaneGeometry(w * 6, h * 5), mc, 0, h / 2, -2.5, fora, false).receiveShadow = false;
    const arv = [];
    for (let i = 0; i < (s.arvores ?? 2); i++) {
      const tx = canvasTex(`arvore${i}`, (c, N) => { const r = rng(20 + i); c.strokeStyle = '#030405'; c.lineCap = 'round'; const galho = (x, y, a, l, wd) => { if (l < 6) return; const x2 = x + Math.cos(a) * l, y2 = y - Math.sin(a) * l; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); galho(x2, y2, a + 0.3 + r() * 0.4, l * 0.72, wd * 0.7); galho(x2, y2, a - 0.3 - r() * 0.4, l * 0.7, wd * 0.7); }; galho(N * 0.5, N, Math.PI / 2, N * 0.26, N * 0.035); });
      const m = new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.3, color: '#000000' });
      const piv = new THREE.Group(); piv.position.set((i ? 0.9 : -0.7) * w, -0.6, -1.2 - i * 0.8); fora.add(piv);
      malha(new THREE.PlaneGeometry(2.6, 2.6), m, 0, 1.3, 0, piv, false); arv.push(piv);
    }
    let chuva = null;
    if (s.chuva) chuva = ctx.clima.chuva({ centro: [0, h / 2, -0.8], tamanho: [w * 2.5, h * 2.5, 1.2], n: s.chuva_n ?? 500, pai: g });
    return {
      obj: g, alvos: { vidro },
      props: {},
      tick: (t) => { const v = ctx.vento(t); arv.forEach((a, i) => { a.rotation.z = rad(3.5) * v * ruidoF(t * 0.5 + i * 3, i); }); if (chuva) chuva.tick(t); },
    };
  },

  /** Cortina de tecido que balança com o vento (vértices animados). */
  cortina(ctx, s) {
    const w = s.largura ?? 0.7, h = s.altura ?? 1.6, nx = 22, ny = 30;
    const geo = new THREE.PlaneGeometry(w, h, nx, ny); geo.translate(0, -h / 2, 0);
    const base = geo.attributes.position.array.slice();
    const m = malha(geo, material({ tex: 'tecido', cor: s.cor ?? '#5a5f5a', seed: 21, lados: 'dois', rep: [2, 2] }));
    const g = new THREE.Group(); g.add(m);
    const varao = malha(new THREE.CylinderGeometry(0.012, 0.012, w + 0.2), METAL(), 0, 0.02, 0, g); varao.rotation.z = Math.PI / 2;
    return {
      obj: g, props: {},
      tick: (t) => {
        const p = geo.attributes.position.array, v = ctx.vento(t) * (s.vento ?? 1);
        for (let i = 0; i < p.length; i += 3) {
          const x = base[i], y = base[i + 1], k = Math.pow(-y / h, 1.5);
          p[i + 2] = 0.035 * Math.sin(x * 26) + v * k * (0.16 * ruidoF(t * 0.55 + x * 1.3, 2) + 0.08);
          p[i] = x + v * k * 0.03 * ruidoF(t * 0.4 + y, 5);
        }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      },
    };
  },

  cama(ctx, s) {
    const w = s.largura ?? 1.4, c = s.comprimento ?? 2.0, g = new THREE.Group();
    const mad = material({ tex: 'madeira', cor: '#3a2a1e', seed: 31 });
    malha(box(w + 0.06, 0.28, c + 0.04), mad, 0, 0.16, 0, g);
    malha(box(w + 0.08, 0.95, 0.06), mad, 0, 0.48, -c / 2 - 0.03, g);
    malha(box(w, 0.2, c - 0.04), material({ tex: 'tecido', cor: '#8d8c86', seed: 32 }), 0, 0.4, 0, g);
    const coberta = malha(box(w + 0.06, 0.1, c * 0.62), material({ tex: 'tecido', cor: s.cor_coberta ?? '#3c4650', seed: 33, rep: [2, 2] }), 0, 0.53, c * 0.19, g);
    coberta.rotation.x = rad(-1.5);
    for (const x of [-w / 4, w / 4]) { const t = malha(box(w / 2 - 0.08, 0.12, 0.38), material({ tex: 'tecido', cor: '#9a988f', seed: 34 }), x, 0.56, -c / 2 + 0.25, g); t.rotation.x = rad(12); }
    return { obj: g, props: {}, alvos: { travesseiro: g.children[g.children.length - 1] } };
  },

  /** Luminária de mesa com luz pontual quente; props: luz (0..1), pisca (0..1). */
  abajur(ctx, s) {
    const g = new THREE.Group();
    malha(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 20), METAL(), 0, 0.02, 0, g);
    malha(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8), METAL(), 0, 0.22, 0, g);
    const cupM = material({ tex: 'tecido', cor: '#b9ab90', seed: 41, lados: 'dois', emissivo: '#e0a060', intensidadeEmissiva: 0 });
    malha(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 24, 1, true), cupM, 0, 0.42, 0, g, false);
    const L = new THREE.PointLight(s.cor ?? '#e3a35f', 0, s.distancia ?? 7, 2); L.position.y = 0.38; g.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.004; }
    const I = (s.intensidade ?? 2.2) * ctx.multLuz;
    let luz = s.luz ?? 1, pisca = 0;
    return {
      obj: g, props: { luz: (v) => (luz = v), pisca: (v) => (pisca = v) },
      tick: (t) => { const f = pisca > 0 ? clamp(1 - pisca * (0.5 + 0.5 * Math.sign(ruido(t * 14, 8) - 0.2))) : 1; L.intensity = I * luz * f; cupM.emissiveIntensity = 0.9 * luz * f; },
    };
  },

  /** Lâmpada de teto pendente. props: luz, pisca. */
  lampada(ctx, s) {
    const g = new THREE.Group(), fio = s.fio ?? 0.45;
    malha(new THREE.CylinderGeometry(0.004, 0.004, fio, 6), material({ cor: '#111111' }), 0, -fio / 2, 0, g, false);
    const bm = material({ cor: '#ddd6c4', emissivo: s.cor ?? '#ffd9a0', intensidadeEmissiva: 0 });
    malha(new THREE.SphereGeometry(0.045, 16, 10), bm, 0, -fio - 0.04, 0, g, false);
    const L = new THREE.PointLight(s.cor ?? '#ffd09a', 0, s.distancia ?? 9, 2); L.position.y = -fio - 0.06; g.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.003; }
    const I = (s.intensidade ?? 4) * ctx.multLuz; let luz = s.luz ?? 1, pisca = 0;
    return { obj: g, props: { luz: (v) => (luz = v), pisca: (v) => (pisca = v) },
      tick: (t) => { const f = pisca > 0 ? clamp(1 - pisca * (ruido(t * 22, 2) > 0.1 ? 1 : 0.15)) : 1; L.intensity = I * luz * f; bm.emissiveIntensity = 3 * luz * f; } };
  },

  /** Calha fluorescente embutida no forro (luminária de escritório): caixa + difusor emissivo + luz pontual abaixo.
   *  s.tamanho [w, d], s.tremor (0..1: oscilação fina e constante do tubo), s.sombra. props: luz, pisca. Determinístico. */
  calha(ctx, s) {
    const g = new THREE.Group(), [w, d] = s.tamanho ?? [1.2, 0.6];
    malha(box(w + 0.06, 0.05, d + 0.06), material({ cor: s.cor_caixa ?? '#b9b39a', rough: 0.6 }), 0, -0.02, 0, g, false);
    const dm = new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color(s.cor ?? '#fff6d8'), emissiveIntensity: 0 });
    malha(box(w, 0.012, d), dm, 0, -0.05, 0, g, false);
    const L = new THREE.PointLight(s.cor_luz ?? s.cor ?? '#ffefc0', 0, s.distancia ?? 7, 2); L.position.y = -0.25; g.add(L);
    if (s.sombra) { L.castShadow = true; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.003; }
    const I = (s.intensidade ?? 3) * ctx.multLuz, tr = s.tremor ?? 0, sd = s.seed ?? 1; let luz = s.luz ?? 1, pisca = 0;
    return { obj: g, luz: L, props: { luz: (v) => (luz = v), pisca: (v) => (pisca = v) },
      tick: (t) => {
        const fz = 1 - tr * 0.06 * (0.5 + 0.5 * ruido(t * 9, sd));                                  // zumbido visual: quase imperceptível
        const f = pisca > 0 ? clamp(1 - pisca * (ruido(t * 22, 2 + sd) > 0.1 ? 1 : 0.12)) : 1;      // falha: degrau, sem suavizar
        L.intensity = I * luz * f * fz; dm.emissiveIntensity = (s.brilho ?? 2.2) * luz * f * fz; } };
  },

  /** Relógio de parede (parado por padrão na hora pedida). */
  relogio(ctx, s) {
    const g = new THREE.Group(), r = s.raio ?? 0.16;
    const fx = canvasTex('mostrador', (c, N) => { c.fillStyle = '#c9c1ad'; c.beginPath(); c.arc(N / 2, N / 2, N / 2, 0, 7); c.fill(); c.strokeStyle = '#1b1915'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.lineWidth = N / 60; c.beginPath(); c.moveTo(N / 2 + Math.sin(a) * N * 0.4, N / 2 - Math.cos(a) * N * 0.4); c.lineTo(N / 2 + Math.sin(a) * N * 0.46, N / 2 - Math.cos(a) * N * 0.46); c.stroke(); } const gr = c.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); gr.addColorStop(0.6, 'rgba(60,45,20,0)'); gr.addColorStop(1, 'rgba(60,45,20,0.5)'); c.fillStyle = gr; c.fillRect(0, 0, N, N); });
    malha(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.04, 32), material({ cor: '#2a2219' }), 0, 0, -0.02, g).rotation.x = Math.PI / 2;
    const face = malha(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ map: fx, roughness: 0.6 }), 0, 0, 0.001, g, false);
    const [hh, mm] = (s.hora ?? '3:10').split(':').map(Number);
    const ponteiro = (comp, larg, ang) => { const p = new THREE.Group(); p.position.z = 0.006; g.add(p); malha(box(larg, comp, 0.004), material({ cor: '#111' }), 0, comp / 2 - 0.01, 0, p, false); p.rotation.z = -ang; return p; };
    ponteiro(r * 0.55, 0.012, (hh % 12 + mm / 60) / 12 * Math.PI * 2); ponteiro(r * 0.8, 0.008, mm / 60 * Math.PI * 2);
    const seg = ponteiro(r * 0.85, 0.003, 0);
    return { obj: g, alvos: { face }, props: {}, tick: (t) => { seg.rotation.z = s.parado === false ? -Math.floor(t) / 60 * Math.PI * 2 : -rad(s.seg ?? 130); } };
  },

  quadro(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.5, h = s.altura ?? 0.38;
    malha(box(w + 0.06, h + 0.06, 0.03), material({ cor: '#2b2117', rough: 0.5 }), 0, 0, 0, g);
    malha(new THREE.PlaneGeometry(w, h), material({ tex: 'quadro', seed: s.seed ?? 17, rough: 0.7 }), 0, 0, 0.016, g, false);
    g.rotation.z = rad(s.torto ?? 0);
    return { obj: g, props: {} };
  },

  /** TV de tubo: estática animada + luz azulada tremulante. props: ligada (0..1). */
  tv(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.55;
    malha(box(w, w * 0.78, w * 0.8), material({ cor: '#1c1c1c', rough: 0.5 }), 0, w * 0.39, 0, g);
    const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const c2 = cv.getContext('2d'), img = c2.createImageData(N, N);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const tela = malha(new THREE.PlaneGeometry(w * 0.8, w * 0.6), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0 }), 0, w * 0.4, w * 0.401, g, false);
    const L = new THREE.PointLight('#9fb4d6', 0, 6, 2); L.position.set(0, w * 0.4, w * 0.6); g.add(L);
    let lig = s.ligada ?? 1; const I = (s.intensidade ?? 1.6) * ctx.multLuz;
    return { obj: g, alvos: { tela }, props: { ligada: (v) => (lig = v) },
      tick: (t) => { const r = rng(Math.floor(t * 24) + 7), d = img.data; for (let i = 0; i < d.length; i += 4) { const v = r() * 255 * (0.6 + 0.4 * Math.sin(i / N / 4 + t * 30)); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } c2.putImageData(img, 0, 0); tx.needsUpdate = true; const f = 0.75 + 0.25 * ruido(t * 18, 4); tela.material.emissiveIntensity = 0.9 * lig; L.intensity = I * lig * f; } };
  },

  /** Lanterna: spot com cone suave. Se spec.camera=true, o núcleo a prende à câmera. props: ligada, intensidade. */
  lanterna(ctx, s) {
    const g = new THREE.Group();
    const L = new THREE.SpotLight(s.cor ?? '#fff1d8', 0, s.distancia ?? 14, rad(s.angulo ?? 17), s.penumbra ?? 0.55, 2);
    L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.0015; L.shadow.camera.near = 0.1;
    g.add(L); const alvo = new THREE.Object3D(); alvo.position.set(0, 0, -3); g.add(alvo); L.target = alvo;
    if (!s.camera) { malha(new THREE.CylinderGeometry(0.022, 0.026, 0.18, 12), material({ cor: '#222' }), 0, 0, 0.09, g).rotation.x = Math.PI / 2; }
    const I = (s.intensidade ?? 30) * ctx.multLuz; let lig = s.ligada ?? 1, mult = 1; L.userData.nominal = I;
    return { obj: g, luz: L, props: { ligada: (v) => (lig = v), intensidade: (v) => (mult = v) },
      tick: (t) => { L.intensity = I * lig * mult * (0.96 + 0.04 * ruido(t * 9, 6)); } };
  },

  cadeira(ctx, s) {
    const g = new THREE.Group(), m = material({ tex: 'madeira', cor: '#3b2b1f', seed: 51 });
    malha(box(0.44, 0.04, 0.42), m, 0, 0.45, 0, g); malha(box(0.44, 0.5, 0.04), m, 0, 0.72, -0.2, g);
    for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) malha(box(0.035, 0.45, 0.035), m, x, 0.225, z, g);
    if (s.roupas) { // monte de roupas que, no escuro, parece alguém sentado
      const tm = material({ tex: 'tecido', cor: '#2a2d30', seed: 52 });
      const a = malha(new THREE.SphereGeometry(0.2, 12, 10), tm, 0, 0.62, -0.08, g); a.scale.set(1.1, 1.3, 0.7);
      const b = malha(new THREE.SphereGeometry(0.11, 12, 10), tm, 0.03, 0.98, -0.16, g); b.scale.set(1, 1.15, 0.9);
    }
    return { obj: g, props: {} };
  },

  mesa(ctx, s) {
    const g = new THREE.Group(), m = material({ tex: 'madeira', cor: s.cor ?? '#3d2d20', seed: 61 }), w = s.largura ?? 0.5, d = s.prof ?? 0.4, h = s.altura ?? 0.55;
    malha(box(w, 0.04, d), m, 0, h, 0, g);
    malha(box(w - 0.04, h - 0.1, d - 0.04), m, 0, (h - 0.1) / 2 + 0.05, 0, g);
    return { obj: g, props: {} };
  },

  /** Espelho de verdade (Reflector do three.js — custa uma renderização extra). */
  espelho(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.45, h = s.altura ?? 0.9;
    malha(box(w + 0.06, h + 0.06, 0.03), material({ cor: '#231c14' }), 0, 0, -0.016, g);
    const ref = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 512, textureHeight: 1024, color: s.tinta ?? '#7d8388' });
    g.add(ref);
    return { obj: g, props: {} };
  },

  /** Sofá de 2–3 lugares (assento, encosto, braços, almofadas). */
  sofa(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 1.9, d = 0.85, tm = material({ tex: 'tecido', cor: s.cor ?? '#3d4239', seed: 81, rep: [2, 1] });
    malha(box(w, 0.42, d), tm, 0, 0.21, 0, g);                                   // base
    malha(box(w, 0.5, 0.2), tm, 0, 0.62, -d / 2 + 0.1, g);                        // encosto
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) malha(box(0.2, 0.25, d), tm, x, 0.54, 0, g);   // braços
    const n = Math.max(2, Math.round(w / 0.7));
    for (let i = 0; i < n; i++) { const a = malha(box((w - 0.42) / n - 0.02, 0.12, d - 0.28), tm, -w / 2 + 0.21 + (i + 0.5) * (w - 0.42) / n, 0.48, 0.06, g); a.rotation.x = rad(-2); }
    if (s.manta) { const m = malha(box(0.6, 0.03, 0.7), material({ tex: 'tecido', cor: '#5a4d3a', seed: 82 }), w / 4, 0.56, 0.05, g); m.rotation.z = rad(8); }
    return { obj: g, props: {} };
  },

  /** Poltrona de balanço. props: balanco (amplitude 0..1; balança sozinha com período ~1,3 s), fase. */
  poltrona(ctx, s) {
    const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
    const mad = material({ tex: 'madeira', cor: '#3a2a1c', seed: 83 }), cou = material({ tex: 'couro', cor: '#3b2a20', seed: 84 });
    for (const x of [-0.3, 0.3]) {                                                      // arcos do balanço: tubo num arco de raio 1,1 m
      const pts = []; for (let i = 0; i <= 12; i++) { const a = -0.5 + i / 12; pts.push(new THREE.Vector3(x, 1.13 - 1.1 * Math.cos(a), 1.1 * Math.sin(a))); }
      malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.024, 6, false), mad, 0, 0, 0, piv);
    }
    malha(box(0.66, 0.08, 0.6), cou, 0, 0.42, 0, piv);
    const enc = malha(box(0.66, 0.75, 0.07), cou, 0, 0.82, -0.3, piv); enc.rotation.x = rad(-12);
    for (const x of [-0.32, 0.32]) { malha(box(0.05, 0.05, 0.55), mad, x, 0.62, 0.02, piv); for (const z of [-0.22, 0.22]) malha(box(0.04, 0.4, 0.04), mad, x, 0.22, z, piv); }
    if (s.manta) { const m = malha(box(0.5, 0.03, 0.45), material({ tex: 'tecido', cor: '#4e4436', seed: 85 }), 0.05, 0.47, 0.02, piv); m.rotation.z = rad(-6); }
    let amp = s.balanco ?? 0, fase = 0;
    return { obj: g, props: { balanco: (v) => (amp = v), fase: (v) => (fase = v) },
      tick: (t) => { piv.rotation.x = rad(9) * amp * Math.sin(2 * Math.PI * t / (s.periodo ?? 1.3) + fase); piv.position.z = -0.08 * piv.rotation.x; } };
  },

  /** Carro low poly (sedã genérico, sem marca). props: farois (0..1), porta (abertura 0..1 da porta do motorista). */
  carro(ctx, s) {
    const g = new THREE.Group(), cor = s.cor ?? '#2e3a40';
    const lata = material({ cor, rough: 0.35, metal: 0.6 }), vidro = material({ cor: '#0b1016', rough: 0.05, metal: 0.4 }), pneu = material({ cor: '#111111', rough: 0.9 });
    malha(box(1.75, 0.55, 4.3), lata, 0, 0.6, 0, g);                                     // corpo
    const cab = malha(box(1.55, 0.5, 2.1), lata, 0, 1.1, -0.25, g); cab.scale.set(1, 1, 1);
    malha(box(1.5, 0.42, 0.04), vidro, 0, 1.1, 0.82, g).rotation.x = rad(-30);           // para-brisa
    malha(box(1.5, 0.4, 0.04), vidro, 0, 1.1, -1.32, g).rotation.x = rad(30);            // vidro traseiro
    for (const x of [-0.78, 0.78]) malha(box(0.04, 0.38, 1.8), vidro, x, 1.12, -0.25, g);  // laterais
    for (const [x, z] of [[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.4], [0.82, -1.4]]) { const r_ = malha(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), pneu, x, 0.32, z, g); r_.rotation.z = Math.PI / 2; }
    const farolM = material({ cor: '#ddd8c8', emissivo: '#fff1d0', intensidadeEmissiva: 0 });
    for (const x of [-0.6, 0.6]) malha(box(0.3, 0.12, 0.04), farolM, x, 0.68, 2.16, g, false);
    const lanM = material({ cor: '#3a1414', emissivo: '#5a1a14', intensidadeEmissiva: 0 });
    for (const x of [-0.65, 0.65]) malha(box(0.28, 0.1, 0.04), lanM, x, 0.72, -2.16, g, false);
    const pivP = new THREE.Group(); pivP.position.set(-0.88, 0.85, 0.65); g.add(pivP);
    malha(box(0.04, 0.5, 1.0), lata, 0, 0, -0.5, pivP);
    const L = new THREE.SpotLight('#fff1d0', 0, 18, rad(28), 0.5, 2); L.position.set(0, 0.7, 2.2); const al = new THREE.Object3D(); al.position.set(0, 0.2, 8); g.add(L, al); L.target = al;
    L.userData.nominal = (s.intensidade ?? 40) * ctx.multLuz;
    let far = s.farois ?? 0, por = s.porta ?? 0;
    return { obj: g, luz: L, alvos: { farol: L }, props: { farois: (v) => (far = v), porta: (v) => (por = v) },
      tick: () => { L.intensity = L.userData.nominal * far; farolM.emissiveIntensity = 2.5 * far; lanM.emissiveIntensity = 0.6 * far; pivP.rotation.y = -rad(60) * por; } };
  },

  /** Carimbo de câmera de segurança (HUD preso à câmera): "CAM 02  24-11-2026  03:47:12" + REC piscando. */
  carimbo(ctx, s) {
    const W = 1024, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c2 = cv.getContext('2d');
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    m.renderOrder = 999; m.frustumCulled = false;
    const [hh, mm, ss] = (s.hora ?? '03:47:00').split(':').map(Number), base = hh * 3600 + mm * 60 + ss;
    let ultimo = -1;
    const desenhar = (t) => {
      const seg = Math.floor(t); const meio = Math.floor(t * 2) % 2; const chave = seg * 2 + meio; if (chave === ultimo) return; ultimo = chave;
      const tot = base + seg, h = String(Math.floor(tot / 3600) % 24).padStart(2, '0'), mi = String(Math.floor(tot / 60) % 60).padStart(2, '0'), se = String(tot % 60).padStart(2, '0');
      c2.clearRect(0, 0, W, H); c2.font = '600 46px "Courier New", monospace'; c2.textBaseline = 'middle';
      c2.fillStyle = 'rgba(0,0,0,0.55)'; c2.fillText(`${s.cam ?? 'CAM 02'}   ${s.data ?? '24-11-2026'}   ${h}:${mi}:${se}`, 22, H / 2 + 3);
      c2.fillStyle = '#e8e8e0'; c2.fillText(`${s.cam ?? 'CAM 02'}   ${s.data ?? '24-11-2026'}   ${h}:${mi}:${se}`, 20, H / 2);
      if (!meio) { c2.fillStyle = '#d8d8d0'; c2.beginPath(); c2.arc(W - 150, H / 2, 13, 0, 7); c2.fill(); c2.fillText('REC', W - 125, H / 2); }
      tx.needsUpdate = true;
    };
    desenhar(0);
    return { obj: m, props: {}, tick: (t) => desenhar(t),
      tickCamera: () => { // encosta no canto superior esquerdo do quadro, a 0,2 m da câmera, qualquer que seja o fov
        const cam = ctx.camera, d = 0.2, hv = 2 * d * Math.tan(rad(cam.fov) / 2), wv = hv * cam.aspect, larg = wv * 0.46;
        m.scale.set(larg, larg, 1); m.position.set(-wv / 2 + larg / 2 + wv * 0.03, hv / 2 - larg * (H / W) / 2 - hv * 0.04, -d);
      } };
  },

  /** Modelo BAIXADO da biblioteca (Poly Haven etc.; licença na ficha). Base no chão e centrado por padrão.
   *  s.altura (m) reescala; s.balanco anima balanço em X; s.tela {pos:[x,y,z], largura, altura, rotY} cria tela de TV
   *  com chiado e luz (prop ligada). props: balanco, ligada. */
  modelo(ctx, s) {
    const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
    const { cena } = modeloBaixado(s.arquivo); piv.add(cena);
    const est = estiloMateriais();
    cena.traverse((o) => { if (!o.isMesh) return; o.castShadow = s.sombra !== false; o.receiveShadow = true;
      if (s.tinta || est.snap) o.material = o.material.clone();
      if (s.tinta) o.material.color?.multiply(new THREE.Color(s.tinta));      // ex.: escurecer um sofá branco
      if (est.snap) aplicarSnap(o.material, est.snap); });
    const box = new THREE.Box3().setFromObject(cena), tam = box.getSize(new THREE.Vector3());
    if (s.altura) { const k = s.altura / tam.y; cena.scale.multiplyScalar(k); box.setFromObject(cena); }
    if (s.alinhar !== false) { const c = box.getCenter(new THREE.Vector3()); cena.position.x -= c.x; cena.position.z -= c.z; cena.position.y -= box.min.y; }
    let amp = s.balanco ?? 0, lig = s.ligada ?? 0, tela = null, L = null, tx = null, img = null, c2 = null;
    if (s.tela) {
      const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; c2 = cv.getContext('2d'); img = c2.createImageData(N, N);
      tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      tela = malha(new THREE.PlaneGeometry(s.tela.largura ?? 0.4, s.tela.altura ?? 0.3), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0 }), ...(s.tela.pos ?? [0, 0.4, 0.3]), piv, false);
      tela.rotation.y = rad(s.tela.rotY ?? 0);
      L = new THREE.PointLight('#9fb4d6', 0, 6, 2); L.position.copy(tela.position).add(new THREE.Vector3(0, 0, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), tela.rotation.y)); piv.add(L);
    }
    const I = (s.intensidade ?? 6) * ctx.multLuz; if (L) L.userData.nominal = I;
    return { obj: g, luz: L ?? undefined, alvos: { centro: cena, ...(tela ? { tela } : {}) }, props: { balanco: (v) => (amp = v), ligada: (v) => (lig = v) },
      tick: (t) => {
        piv.rotation.x = rad(s.graus_balanco ?? 8) * amp * Math.sin(2 * Math.PI * t / (s.periodo ?? 1.3));
        if (tela) { const r = rng(Math.floor(t * 24) + 7), d = img.data; for (let i = 0; i < d.length; i += 4) { const v = r() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } c2.putImageData(img, 0, 0); tx.needsUpdate = true;
          tela.material.emissiveIntensity = 0.9 * lig; tela.visible = lig > 0.01; L.intensity = I * lig * (0.75 + 0.25 * ruido(t * 18, 4)); }
      } };
  },

  /** Chão de "fora do mapa": plano enorme com grade (sem luz, aparece em qualquer escuro). s.tamanho, s.celula, s.cor, s.linha. */
  grade(ctx, s) {
    const T = s.tamanho ?? 400, cel = s.celula ?? 2;
    const tx = canvasTex(`grade-${s.cor}-${s.linha}`, (c, N) => { c.fillStyle = s.cor ?? '#77797b'; c.fillRect(0, 0, N, N); c.strokeStyle = s.linha ?? '#a9abad'; c.lineWidth = N / 40; c.strokeRect(0, 0, N, N); });
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(T / cel, T / cel);
    const g = new THREE.Group(); const m = malha(new THREE.PlaneGeometry(T, T), new THREE.MeshBasicMaterial({ map: tx }), 0, 0, 0, g, false); m.rotation.x = -Math.PI / 2;
    return { obj: g, props: {} };
  },

  caixa(ctx, s) {
    const [w, h, d] = s.tamanho ?? [0.5, 0.5, 0.5];
    const g = new THREE.Group(), geo = box(w, h, d), mat = material(s.material ?? { cor: '#444' });
    const acabamento = s.material?.acabamento;
    if (acabamento?.metros !== undefined) uvMetricasCaixa(geo, acabamento.metros);
    if (acabamento?.mascara) mascararAcabamento(mat, acabamento.mascara, [w, h]);
    malha(geo, mat, 0, h / 2, 0, g);
    return { obj: g, props: {} };
  },

  /** Sombra de alguém que NÃO aparece: corpo invisível que só projeta sombra. props: caminho (0..1 ao longo de pontos [x,z]). */
  sombra(ctx, s) {
    const g = new THREE.Group();
    const inv = ctx.debug ? new THREE.MeshBasicMaterial({ color: '#ff2a2a', wireframe: true }) : new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    malha(new THREE.CapsuleGeometry(0.19, 1.05, 4, 10), inv, 0, 0.82, 0, g).receiveShadow = false;
    malha(new THREE.SphereGeometry(0.12, 12, 10), inv, 0, 1.6, 0, g).receiveShadow = false;
    const pts = (s.pontos ?? [[0, 0], [0, -1]]).map(([x, z]) => [x, 0, z]);
    const altura = s.chao ?? 0;
    const pos = (u) => { const p = spline(pts, u); g.position.set(p[0], altura + 0.025 * Math.abs(Math.sin(u * 22)), p[2]); };
    const vis = (v) => v > 0.0001 && (v < 0.9999 || !!s.fica);
    pos(s.caminho ?? 0); g.visible = vis(s.caminho ?? 0);
    return { obj: g, props: { caminho: (v) => { pos(v); g.visible = vis(v); } } };
  },
};

// BREU-016 A5–A9 (Claude, 25/11): peças em motor/pecas-breu016b.js (crt_texto, foto_mesa, pichacao, carrinho_rc). Só acréscimo.
import { PECAS_BREU016B } from './pecas-breu016b.js';
Object.assign(OBJETOS, PECAS_BREU016B);

// Teste "corredor bodycam" (Claude, 27/11): peças em motor/pecas-hall.js (cidade, refri, rack, entulho, pendente). Só acréscimo.
import { PECAS_HALL } from './pecas-hall.js';
Object.assign(OBJETOS, PECAS_HALL);

// Estudo "cenário 3D + bonecos 2D" (Claude, 28/11): peças em motor/pecas-cenario2d.js. Só acréscimo.
import { PECAS_CENARIO2D } from './pecas-cenario2d.js';
Object.assign(OBJETOS, PECAS_CENARIO2D);

// Teste "cutscene de PS2" (Claude, 28/11): igreja colonial, adro, cemitério, postes, palmeiras, corvos, céu. Só acréscimo.
import { PECAS_PS2 } from './pecas-ps2.js';
Object.assign(OBJETOS, PECAS_PS2);

// Teste PS2 v3 (Claude, 28/11): céu de tempestade, igreja gótica, encapuzados, praça. Só acréscimo.
import { PECAS_PS2_ORDEM } from './pecas-ps2-ordem.js';
Object.assign(OBJETOS, PECAS_PS2_ORDEM);

// codex-39: overlay de reflexo opcional; registros anteriores preservados.
import { PECAS_MOLHADAS } from './chao-molhado.js';
Object.assign(OBJETOS, PECAS_MOLHADAS);

import { PECAS_FURADEIRA } from './pecas-furadeira.js';
Object.assign(OBJETOS, PECAS_FURADEIRA);

// codex-43: peças arquitetônicas genéricas.
import { PECAS_GENERICAS } from './pecas-genericas.js';
Object.assign(OBJETOS, PECAS_GENERICAS);

// Galeria comercial modular a céu aberto.
import { PECAS_GALERIA } from './pecas-galeria.js';
Object.assign(OBJETOS, PECAS_GALERIA);

// Shopping a céu aberto refeito do zero pelo Claude (29/11), para comparar com a galeria do Codex. Só acréscimo.
import { PECAS_SHOPPING } from './pecas-shopping.js';
Object.assign(OBJETOS, PECAS_SHOPPING);

import { PECAS_LANCHONETE } from './pecas-lanchonete.js';
Object.assign(OBJETOS, PECAS_LANCHONETE);

import { PECAS_BECO } from './pecas-beco.js';
Object.assign(OBJETOS, PECAS_BECO);

// Beco noturno refeito do zero pelo Claude (29/11), para comparar com o beco do Codex. Só acréscimo.
import { PECAS_VIELA } from './pecas-viela.js';
Object.assign(OBJETOS, PECAS_VIELA);

// Projeção de imagem sobre massas 3D (Claude, 29/11). Só acréscimo.
import { PECAS_PROJECAO } from './pecas-projecao.js';
Object.assign(OBJETOS, PECAS_PROJECAO);

// Mercadinho escuro a partir de referência (Claude, 29/11). Só acréscimo.
import { PECAS_MERCADO } from './pecas-mercado.js';
Object.assign(OBJETOS, PECAS_MERCADO);

// Rio noturno a partir de referência (Claude, 29/11). Só acréscimo.
import { PECAS_RIO } from './pecas-rio.js';
Object.assign(OBJETOS, PECAS_RIO);

import { PECAS_CASTELO } from './pecas-castelo.js';
Object.assign(OBJETOS, PECAS_CASTELO);

// BREU-034 Musashi: encouraçado, mar, colunas de água, fumaça, céu (Claude, 02/12). Só acréscimo.
import { PECAS_MUSASHI } from './pecas-musashi.js';
Object.assign(OBJETOS, PECAS_MUSASHI);

// Partículas (fumaça, coluna de água), rastro de espuma e cortina de fibra (Claude, 03/12, BREU-034). Só acréscimo.
import { PECAS_PARTICULAS } from './pecas-particulas.js';
Object.assign(OBJETOS, PECAS_PARTICULAS);

// Oceano com reflexo (Water do three.js, normais em código) e céu noturno (Claude secundário, 06/12, BREU-034). Só acréscimo.
import { PECAS_OCEANO } from './pecas-oceano.js';
Object.assign(OBJETOS, PECAS_OCEANO);

// Pedreira-piscina em diorama, réplica do vídeo de @SolutionB2u (Claude, 03/12). Só acréscimo.
import { PECAS_PEDREIRA } from './pecas-pedreira.js';
Object.assign(OBJETOS, PECAS_PEDREIRA);

// Cemitério da capela em diorama, noite (Claude, 04/12). Só acréscimo.
import { PECAS_CEMITERIO } from './pecas-cemiterio.js';
Object.assign(OBJETOS, PECAS_CEMITERIO);
import { PECAS_RONDA } from './pecas-ronda.js';
Object.assign(OBJETOS, PECAS_RONDA);

// Vila de Natal em diorama, noite de neve (Claude, 03/12). Só acréscimo.
import { PECAS_NATAL } from './pecas-natal.js';
Object.assign(OBJETOS, PECAS_NATAL);

// Estrada de terra à noite (Claude, 03/12)
import { PECAS_ESTRADA } from './pecas-estrada.js';
Object.assign(OBJETOS, PECAS_ESTRADA);

// Passagem de metrô no subsolo, reconstrução da curta MiniDV (Claude, 04/12). Só acréscimo.
import { PECAS_METRO } from './pecas-metro.js';
Object.assign(OBJETOS, PECAS_METRO);

// Vila à beira do rio, noite de verão (Claude, 04/12): reconstrução do clima de um clipe "cozy game" do X. Só acréscimo.
import { PECAS_VILA_RIO } from './pecas-vila-rio.js';
Object.assign(OBJETOS, PECAS_VILA_RIO);

// Vila do rio V3, refeita do zero como um nível de jogo (Claude, 04/12). Só acréscimo.
import { PECAS_VILA3 } from './pecas-vila3.js';
Object.assign(OBJETOS, PECAS_VILA3);

// Obra que se monta sozinha (Claude, 04/12): método da skill MIT threejs-architecture-effects. Só acréscimo.
import { PECAS_OBRA } from './pecas-obra.js';
Object.assign(OBJETOS, PECAS_OBRA);

// Terminal na mata (Claude, 04/12): reconstrução isométrica, peças tm_*. Só acréscimo.
import { PECAS_TERMINAL } from './pecas-terminal.js';
Object.assign(OBJETOS, PECAS_TERMINAL);

import { PECAS_ROBO } from './pecas-robo.js';
Object.assign(OBJETOS, PECAS_ROBO);

// Ilhas flutuantes em voxel (Claude, 06/12): teste de estilo da Curadoria #42, peças vx_*. Só acréscimo.
import { PECAS_VOXEL } from './pecas-voxel.js';
Object.assign(OBJETOS, PECAS_VOXEL);

// Chama/fumaça em pixel por folha de sprite (Claude secundário, 06/12): teste da Curadoria #51 (Codixel). Só acréscimo.
import { PECAS_CODIXEL } from './pecas-codixel.js';
Object.assign(OBJETOS, PECAS_CODIXEL);

// Estaleiro de Nagasaki 1938–1940: morros com casas, carreira + pórtico, quilha, barcos, navio de passageiros, onda do
// lançamento (Claude secundário, 06/12, BREU-034 T2). Só acréscimo.
import { PECAS_ESTALEIRO } from './pecas-estaleiro.js';
Object.assign(OBJETOS, PECAS_ESTALEIRO);
import { PECAS_FUNDO } from './pecas-fundo.js';
Object.assign(OBJETOS, PECAS_FUNDO);
