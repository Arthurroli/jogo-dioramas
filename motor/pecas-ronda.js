// Short do Breu "A ronda" (Claude, 03/12/2026): ficção original no cemitério da capela.
// cap_interior · ronda_lampiao · ronda_visivel · ronda_janela · ronda_tela
// O interior da capela é um diorama à parte (em s.origem); a passagem é a câmera mergulhando pela porta + corte.
import * as THREE from 'three';
import { rng } from './util.js';
import { texturasCemiterio as texturas, caixaCemiterio as caixa, chamaCemiterio as chama, blocoCemiterio as bloco } from './pecas-cemiterio.js';

const dentro = (lista, t) => (lista ?? []).some(([a, b]) => t >= a && t <= b);
const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
function tex(w, h, pintar, rep = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// intensidade de uma chama/lampião com apagões: tremula fora; dentro do apagão, dois soluços e escuro
function brilho(t, apagoes, fim) {
  if (fim !== undefined && t >= fim) return 0;
  let k = 0.9 + 0.06 * Math.sin(t * 13.3) + 0.04 * Math.sin(t * 31.1);
  if (Math.sin(t * 2.7) * Math.sin(t * 0.61) > 0.95) k *= 0.4;
  const ap = (apagoes ?? []).find(([a, b]) => t >= a && t <= b);
  if (ap) { const u = (t - ap[0]) / (ap[1] - ap[0]); k = (u < 0.12 || (u > 0.45 && u < 0.53)) ? 0.25 : 0; }
  return k;
}

// livro da ronda: páginas pautadas com a letra do vigia; a última linha é a da virada
function paginaLivro(linhas, destaque) {
  return tex(1024, 640, (g, W, H) => {
    g.fillStyle = '#d9cba6'; g.fillRect(0, 0, W, H);
    const r = rng(9); for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(90,60,20,${r() * 0.06})`; g.fillRect(r() * W, r() * H, 2 + r() * 6, 2 + r() * 6); }
    const bord = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); bord.addColorStop(0, 'rgba(0,0,0,0)'); bord.addColorStop(1, 'rgba(70,40,10,0.45)'); g.fillStyle = bord; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(40,25,10,0.5)'; g.fillRect(W / 2 - 3, 0, 6, H); // lombada
    g.strokeStyle = 'rgba(70,90,130,0.35)'; g.lineWidth = 2;
    for (let y = 90; y < H - 30; y += 58) { g.beginPath(); g.moveTo(30, y); g.lineTo(W / 2 - 20, y); g.moveTo(W / 2 + 20, y); g.lineTo(W - 30, y); g.stroke(); }
    g.textBaseline = 'alphabetic';
    linhas.forEach(([txt, pag, lin], i) => {
      const x = pag === 0 ? 40 : W / 2 + 34, y = 84 + lin * 58;
      const ult = i === destaque;
      g.fillStyle = ult ? '#1b0f08' : '#2e2216'; g.font = `${ult ? 'bold ' : ''}${ult ? 38 : 25}px "Segoe Script", "Bradley Hand", "Comic Sans MS", cursive`;
      g.save(); g.translate(x, y); g.rotate(ult ? -0.015 : (i % 2 ? 0.01 : -0.008)); g.fillText(txt, 0, 0); g.restore();
    });
  });
}

export const PECAS_RONDA = {
  // Interior da capela como diorama próprio: chão de lajotas sobre pedestal, paredes caiadas (fundo e esquerda inteiras,
  // frente com a porta e corte em degrau, direita só um toco), bancos, altar com velas, crucifixo, castiçais, janelas de lua,
  // livro da ronda aberto no 1º banco. Local: chão em y=0, nave ao longo de z (altar em -z, porta em +z).
  // s.origem [x,y,z] · s.livro {linhas: [[texto, pagina 0|1, linha]], destaque: índice} · props: porta (0 aberta → 1 fechada)
  cap_interior(ctx, s) {
    const T = texturas(), g = new THREE.Group(), r = rng(s.seed ?? 71);
    g.position.set(...(s.origem ?? [30, 3, 5]));
    // s.largura/fundo/altura (medidas internas) · s.fileiras · s.pedestal (false = assenta no chão da cena) · s.corte (altura das paredes da frente e da direita)
    const W = s.largura ?? 5, D = s.fundo ?? 7, H = s.altura ?? 3.2, e = 0.2, C = s.corte ?? 0.7, k = Math.min(1, W / 5);
    const cal = T.cal.clone(); cal.repeat.set(W / 2.3, H / 2.3); cal.needsUpdate = true;
    const parede = new THREE.MeshStandardMaterial({ map: cal, roughness: 0.95 });
    const topoCorte = new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 1 });
    const madeira = new THREE.MeshStandardMaterial({ color: '#4a3322', roughness: 0.85 }), madEsc = new THREE.MeshStandardMaterial({ color: '#2a1c12', roughness: 0.9 });
    const ferro = new THREE.MeshStandardMaterial({ color: '#2a2622', metalness: 0.6, roughness: 0.5 }), latao = new THREE.MeshStandardMaterial({ color: '#8a6a30', metalness: 0.8, roughness: 0.35 });
    const cera = new THREE.MeshStandardMaterial({ color: '#e6dcc4', roughness: 0.7 });
    if (s.pedestal !== false) {
      const ped = bloco(W + 0.7, 0.9, D + 0.7, r, 0.7); ped.position.set(0, -0.45, 0); g.add(ped);
      const base = sombra(new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.3, D + 1.2), new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.6 })), false, true); base.position.set(0, -1.05, 0); g.add(base);
    }
    const laj = tex(512, 512, (c, w, h) => {
      c.fillStyle = '#5b5148'; c.fillRect(0, 0, w, h); const n = 4, q = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 70 + r() * 30; c.fillStyle = `rgb(${v + 12},${v + 4},${v - 4})`; c.fillRect(i * q + 3, j * q + 3, q - 6, q - 6);
        for (let m = 0; m < 40; m++) { c.fillStyle = `rgba(20,15,10,${r() * 0.15})`; c.fillRect(i * q + r() * q, j * q + r() * q, 3 + r() * 10, 2 + r() * 6); } }
    }, true); laj.repeat.set(W / 1.0, D / 1.0);
    const chao = sombra(new THREE.Mesh(new THREE.BoxGeometry(W + 2 * e, 0.04, D + 2 * e), new THREE.MeshStandardMaterial({ map: laj, roughness: 0.8 })), false, true); chao.position.y = 0.02; g.add(chao);
    const tap = sombra(new THREE.Mesh(new THREE.PlaneGeometry(0.7 * k + 0.1, D - 1.4), new THREE.MeshStandardMaterial({ color: '#5a1a16', roughness: 1 })), false, true); tap.rotation.x = -Math.PI / 2; tap.position.set(0, 0.045, 0.4); g.add(tap);
    // paredes: fundo e esquerda inteiras; frente e direita cortadas em C (corte de maquete, com o topo escuro)
    const muro = (x, z, w, h, d) => { caixa(g, parede, x, h / 2, z, w, h, d); if (h <= C + 0.01) caixa(g, topoCorte, x, h + 0.005, z, w, 0.01, d).castShadow = false; };
    muro(0, -D / 2 - e / 2, W + 2 * e, H, e);
    muro(-W / 2 - e / 2, 0, e, H, D);
    muro(W / 2 + e / 2, 0, e, C, D);
    const pw = 0.9 * Math.max(0.85, k), fz = D / 2 + e / 2, lw = (W + 2 * e - pw) / 2;
    muro(-pw / 2 - lw / 2, fz, lw, C, e); muro(pw / 2 + lw / 2, fz, lw, C, e);
    // folha da porta (cortada na mesma altura), dobradiça à esquerda, abre para dentro: prop porta 0 aberta → 1 fechada
    const pivP = new THREE.Group(); pivP.position.set(-pw / 2, 0, D / 2 + 0.02); g.add(pivP);
    caixa(pivP, madeira, pw / 2 - 0.02, C / 2, 0, pw - 0.04, C, 0.06); caixa(pivP, madEsc, pw / 2, C * 0.5, -0.035, pw - 0.1, 0.05, 0.01);
    let porta = 0; const setPorta = () => { pivP.rotation.y = -(1 - porta) * 1.75; }; setPorta();
    // janelas de lua na parede esquerda
    const vidro = new THREE.MeshBasicMaterial({ color: '#5d7fb8', toneMapped: false }), janelas = [];
    const jz = s.janelas ?? [-D * 0.23, D * 0.19], jh = Math.min(1.3, H * 0.42), jy = H * 0.58;
    for (const zz of jz) {
      const j = new THREE.Mesh(new THREE.PlaneGeometry(0.6 * k + 0.15, jh), vidro); j.position.set(-W / 2 + 0.005, jy, zz); j.rotation.y = Math.PI / 2; g.add(j); janelas.push(j);
      for (let m = -1; m <= 1; m++) caixa(g, ferro, -W / 2 + 0.03, jy, zz + m * 0.18 * k, 0.03, jh, 0.03).castShadow = false;
      caixa(g, parede, -W / 2 + 0.08, jy - jh / 2 - 0.04, zz, 0.16, 0.08, 0.6 * k + 0.3);
      const lua = new THREE.SpotLight('#7f9ed8', 1.6 * ctx.multLuz, 7, 0.55, 0.6, 1.5); lua.position.set(-W / 2 - 1.2, H, zz); lua.target.position.set(0.2, 0, zz + 0.3); g.add(lua, lua.target);
    }
    // bancos de cada lado do corredor
    const nb = s.fileiras ?? 4, bl = W / 2 - 0.5 - 0.15, bx = 0.42 + bl / 2, z0 = -D / 2 + (s.altar_fundo ?? 1.9), dz = Math.min(1.15, (D / 2 - 0.5 - z0) / Math.max(1, nb - 0.5));
    // 1ª fileira sem encosto (s.primeira_sem_encosto): de cima, o encosto escondia o assento e o livro
    const banco = (x, z, encosto = true) => { const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b);
      caixa(b, madeira, 0, 0.42, 0, bl, 0.05, 0.34); if (encosto) caixa(b, madeira, 0, 0.72, 0.16, bl, 0.4, 0.04); caixa(b, madEsc, 0, 0.22, -0.1, bl - 0.05, 0.04, 0.04);
      for (const sx of [-bl / 2 + 0.04, bl / 2 - 0.04]) caixa(b, madEsc, sx, 0.42, 0.02, 0.05, 0.84, 0.4); return b; };
    for (let i = 0; i < nb; i++) for (const sx of [-1, 1]) banco(sx * bx, z0 + i * dz, !(i === 0 && s.primeira_sem_encosto));
    // altar, toalha, crucifixo, velas e castiçais
    const za = -D / 2 + 0.55 * k + 0.15;
    caixa(g, madeira, 0, 0.1, za + 0.1, 2.0 * k + 0.3, 0.2, 1.2 * k + 0.3);
    caixa(g, madeira, 0, 0.6, za, 1.3 * k + 0.2, 0.8, 0.5 * k + 0.1);
    caixa(g, new THREE.MeshStandardMaterial({ color: '#e9e2d0', roughness: 0.9 }), 0, 1.02, za, 1.4 * k + 0.25, 0.03, 0.6 * k + 0.1);
    const cruz = new THREE.Group(); cruz.position.set(0, Math.min(2.3, H * 0.75), -D / 2 + 0.06); g.add(cruz); caixa(cruz, madEsc, 0, 0, 0, 0.08, 0.9, 0.06); caixa(cruz, madEsc, 0, 0.18, 0, 0.5, 0.08, 0.06);
    const chamas = [], luzes = [];
    const vela = (x, y, z, h) => { const v = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, h, 8), cera), false, true); v.position.set(x, y + h / 2, z); g.add(v);
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 5), chama()); c.position.set(x, y + h + 0.03, z); g.add(c); chamas.push([c, r() * 6]); };
    for (const dx of [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]) vela(dx * k * 1.1, 1.04, za - 0.08, 0.14 + r() * 0.12);
    for (const sx of [-1, 1]) { const cx = sx * (1.0 * k + 0.3), cz = za + 0.35; caixa(g, latao, cx, 0.55, cz, 0.05, 1.1, 0.05); caixa(g, latao, cx, 0.05, cz, 0.22, 0.1, 0.22); caixa(g, latao, cx, 1.1, cz, 0.15, 0.04, 0.15); vela(cx, 1.12, cz, 0.28); }
    for (let m = 0; m < 9; m++) vela(-W / 2 + 0.25 + r() * 0.3, 0.04, (s.votivas_z ?? 0) - 0.5 + r() * 1.1, 0.06 + r() * 0.1);
    for (const [x, y, z, I] of [[0, 1.6, za + 0.5, 4.2], [-(1.0 * k + 0.3), 1.6, za + 0.6, 1.4], [1.0 * k + 0.3, 1.6, za + 0.6, 1.4], [-W / 2 + 0.6, 0.5, s.votivas_z ?? 0, 1.6]]) {
      const Lz = new THREE.PointLight('#ff9a48', I * ctx.multLuz, 6, 2); Lz.position.set(x, y, z); if (I > 3) { Lz.castShadow = true; Lz.shadow.mapSize.set(1024, 1024); Lz.shadow.bias = -0.003; } g.add(Lz); luzes.push([Lz, I]); }
    // livro da ronda aberto no 1º banco da esquerda, na ponta do corredor
    const lv = s.livro ?? {}, linhas = lv.linhas ?? [['Ronda 22h · portão fechado', 0, 0], ['Ronda 23h · sem novidade', 0, 1], ['Ronda 0h · lampião falhou', 0, 2], ['na fileira dos anjos', 0, 3],
      ['Ronda 1h · alguém na cova nova', 1, 0], ['tranquei a capela', 1, 1], ['Vigia ainda lá fora.', 1, 3]];
    const livro = new THREE.Group(); livro.position.set(-bx - 0.1, 0.45, z0); livro.rotation.y = 0.12; livro.scale.setScalar(s.livro_escala ?? 1); g.add(livro);
    caixa(livro, new THREE.MeshStandardMaterial({ color: '#3a1d12', roughness: 0.8 }), 0, 0.005, 0, 0.5, 0.012, 0.33);
    const pag = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), new THREE.MeshStandardMaterial({ map: paginaLivro(linhas, lv.destaque ?? linhas.length - 1), roughness: 0.9 }));
    pag.rotation.x = -Math.PI / 2; pag.position.y = 0.025; livro.add(pag); pag.receiveShadow = true;
    vela(-bx + bl / 2 - 0.14, 0.45, z0 - 0.08, 0.07);
    const Lv = new THREE.PointLight('#ffa860', 0.45 * ctx.multLuz, 2, 2); Lv.position.set(-bx + bl / 2 - 0.2, 0.8, z0); g.add(Lv); luzes.push([Lv, 0.45]);
    return {
      obj: g, luzes, alvos: { livro, porta: pivP, janela: janelas[janelas.length - 1] },
      props: { porta: (v) => { porta = v; setPorta(); } },
      tick(t) {
        chamas.forEach(([c, f]) => c.scale.set(1, 1.6 + 0.5 * Math.sin(t * 11 + f), 1));
        luzes.forEach(([Lz, I], i) => { Lz.intensity = I * ctx.multLuz * (0.86 + 0.08 * Math.sin(t * 8.7 + i) + 0.05 * Math.sin(t * 19.3 + i * 2)); });
      },
    };
  },

  // Lampião de mão preso à mão de um ator (osso hand_r/hand_l), sempre pendurado na vertical; luz com apagões.
  // s.ator · s.mao ('hand_r') · s.apagoes [[t0,t1]] · s.fim (apaga de vez) · s.visivel [[t0,t1]] · s.intensidade · s.alcance
  ronda_lampiao(ctx, s) {
    const g = new THREE.Group(), ferro = new THREE.MeshStandardMaterial({ color: '#1a1714', metalness: 0.6, roughness: 0.5 });
    const vidroM = new THREE.MeshBasicMaterial({ color: '#ffcf8a', toneMapped: false });
    const corpo = new THREE.Group(); corpo.position.y = -0.17; g.add(corpo);
    const vidro = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.1), vidroM); corpo.add(vidro);
    const teto = sombra(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.07, 4), ferro), false); teto.position.y = 0.1; teto.rotation.y = Math.PI / 4; corpo.add(teto);
    caixa(corpo, ferro, 0, -0.075, 0, 0.12, 0.02, 0.12).castShadow = false;
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) caixa(corpo, ferro, dx * 0.05, 0, dz * 0.05, 0.012, 0.14, 0.012).castShadow = false;
    caixa(g, ferro, 0, -0.04, 0, 0.01, 0.08, 0.01).castShadow = false; // alça
    const I = (s.intensidade ?? 3.2) * ctx.multLuz, luz = new THREE.PointLight('#ffb466', I, s.alcance ?? 7, 2);
    luz.position.y = -0.17; luz.castShadow = s.sombra !== false; luz.shadow.mapSize.set(1024, 1024); luz.shadow.bias = -0.003; luz.shadow.camera.near = 0.05; g.add(luz);
    const cor = new THREE.Color('#ffcf8a'), off = new THREE.Color('#2a1d10'), p = new THREE.Vector3();
    let osso = null;
    return {
      obj: g, luz, props: {},
      tickCamera(t) { // depois dos atores: a mão já está na pose de t
        const vis = !s.visivel || dentro(s.visivel, t); g.visible = vis; luz.visible = vis; if (!vis) return;
        const e = ctx.entidades[s.ator]; if (!e) return;
        if (!osso) osso = e.obj.getObjectByName(s.mao ?? 'hand_r');
        if (!osso || (e.obj.visible === false)) { g.visible = false; luz.visible = false; return; }
        osso.updateWorldMatrix(true, false); p.setFromMatrixPosition(osso.matrixWorld); g.position.copy(p);
        g.rotation.set(0.05 * Math.sin(t * 3.1), 0, 0.06 * Math.sin(t * 2.3));
        const k = brilho(t, s.apagoes, s.fim); luz.intensity = I * k; vidroM.color.copy(off).lerp(cor, Math.min(1, k * 1.1));
      },
    };
  },

  // Mostra/esconde atores ou objetos por janelas de tempo. s.alvos {id: [[t0,t1], ...]}
  ronda_visivel(ctx, s) {
    return { obj: new THREE.Object3D(), props: {}, tick(t) {
      for (const [id, jan] of Object.entries(s.alvos ?? {})) { const e = ctx.entidades[id]; if (e) e.obj.visible = dentro(jan, t); }
    } };
  },

  // Janela acesa da capela vista de fora, com a silhueta do vigia (cabeça e ombros) atrás do vidro.
  // A silhueta some em cada apagão (pisca) e, a partir de s.some, não volta; a janela apaga em s.fim.
  // s.em [x,y,z] · s.rotY (graus; normal da janela) · s.largura · s.altura · s.apagoes · s.some · s.fim · s.de (começa a existir)
  ronda_janela(ctx, s) {
    const g = new THREE.Group(); g.position.set(...(s.em ?? [4.11, 4.5, 3.0])); g.rotation.y = THREE.MathUtils.degToRad(s.rotY ?? 90);
    const Wd = s.largura ?? 0.4, Hd = s.altura ?? 0.75;
    const fundo = tex(256, 480, (c, w, h) => { const gr = c.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.55, h * 0.6); gr.addColorStop(0, '#ffc46a'); gr.addColorStop(0.6, '#c06a26'); gr.addColorStop(1, '#4a2208'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const silh = tex(256, 480, (c, w, h) => { c.filter = 'blur(4px)'; c.fillStyle = '#0b0704';
      c.beginPath(); c.ellipse(w * 0.47, h * 0.5, w * 0.12, h * 0.08, 0.08, 0, Math.PI * 2); c.fill();            // cabeça (capuz)
      c.beginPath(); c.moveTo(w * 0.38, h * 0.56); c.bezierCurveTo(w * 0.2, h * 0.61, w * 0.12, h * 0.7, w * 0.1, h * 0.84); c.lineTo(w * 0.08, h); c.lineTo(w * 0.86, h); c.lineTo(w * 0.84, h * 0.84);
      c.bezierCurveTo(w * 0.82, h * 0.7, w * 0.74, h * 0.61, w * 0.56, h * 0.56); c.closePath(); c.fill(); });
    const mF = new THREE.MeshBasicMaterial({ map: fundo, toneMapped: false, color: '#ffffff' });
    const mS = new THREE.MeshBasicMaterial({ map: silh, transparent: true, depthWrite: false });
    const pF = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), mF), pS = new THREE.Mesh(new THREE.PlaneGeometry(Wd, Hd), mS);
    pF.position.z = 0.006; pS.position.z = 0.009; g.add(pF, pS);
    const ferro = new THREE.MeshBasicMaterial({ color: '#0d0a08' });
    for (let k = -1; k <= 1; k++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.02, Hd), ferro); b.position.set(k * 0.12, 0, 0.012); g.add(b); }
    const luz = new THREE.PointLight('#ff9d4a', (s.luz ?? 0.8) * ctx.multLuz, 3, 2); luz.position.set(0, 0, 0.4); g.add(luz);
    const quente = new THREE.Color('#ffffff'), apag = new THREE.Color('#1a0d05');
    return { obj: g, luz, props: {}, tick(t) {
      const vivo = s.de === undefined || t >= s.de; g.visible = vivo; if (!vivo) return;
      const k = s.fim !== undefined && t >= s.fim ? 0 : 0.85 + 0.1 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7);
      mF.color.copy(apag).lerp(quente, k); luz.intensity = (s.luz ?? 0.8) * ctx.multLuz * k;
      const ap = (s.apagoes ?? []).find(([a, b]) => t >= a && t <= b);
      let vis = !(s.some !== undefined && t >= s.some);
      if (vis && ap) { const u = (t - ap[0]) / (ap[1] - ap[0]); vis = (u > 0.2 && u < 0.3) || (u > 0.55 && u < 0.6); } // pisca e some
      pS.visible = vis;
    } };
  },

  // Tela chapada presa à câmera (use "camera": true no objeto): passagem por preto e fim no escuro. prop opacidade 0..1
  ronda_tela(ctx, s) {
    const m = new THREE.MeshBasicMaterial({ color: s.cor ?? '#000000', transparent: true, opacity: s.opacidade ?? 0, depthTest: false, depthWrite: false, toneMapped: false });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), m); p.renderOrder = 9999; p.frustumCulled = false;
    const g = new THREE.Group(); g.add(p); p.position.z = -0.3;
    return { obj: g, props: { opacidade: (v) => { m.opacity = v; p.visible = v > 0.001; } } };
  },
};
