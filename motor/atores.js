// Personagens. Nada infantil, sem rosto: (1) carta 2D com silhueta e luz de recorte; (2) manequim 3D articulado.
import * as THREE from 'three';
import { material } from './materiais.js';
import { malha } from './objetos.js';
import { rad, clamp, lerp, spline, EASE, ruido, rng } from './util.js';
import { modelo as modeloBaixado } from './recursos.js';
const AJ_E = new THREE.Euler(), AJ_Q = new THREE.Quaternion(); // ajustes por osso (humano)

// ---------------------------------------------------------------------------------------------
// Carta 2D: silhueta de adulto SENTADO (vista 3/4 de lado), desenhada por código. Luz de recorte (rim) do lado da janela.
// props: cabeca (-1 olhando para frente/esquerda … +1 virada para trás/direita), tensao (0..1 ombros sobem, coluna endireita)
export function carta2d(ctx, s) {
  const W = 512, H = 1024, rimCor = s.recorte ?? '#9db4dc', corpo = s.cor ?? '#0c0e11';
  const cvB = document.createElement('canvas'), cvE = document.createElement('canvas');
  const cvT = document.createElement('canvas');
  cvB.width = cvE.width = cvT.width = W; cvB.height = cvE.height = cvT.height = H;
  const txB = new THREE.CanvasTexture(cvB), txE = new THREE.CanvasTexture(cvE);
  txB.colorSpace = txE.colorSpace = THREE.SRGBColorSpace;
  const lado = s.recorte_lado === 'dir' ? 1 : -1;
  // Adulto sentado, 3/4 de costas, cotovelos nos joelhos, cabeça um pouco à frente. Proporções reais (cabeça ≈ 1/7,5).
  const cabeloR = rng(s.seed ?? 5); const fios = Array.from({ length: 26 }, () => [cabeloR(), cabeloR()]);
  function forma(g, cab, ten) {
    const o = -ten * 16, hx = 262 + cab * 10, hy = 262 + ten * 10;     // ombros sobem; cabeça encolhe entre eles
    g.beginPath();
    g.moveTo(hx - 20, hy + 48); g.bezierCurveTo(hx - 24, hy + 78, 236, 330 + o, 200, 348 + o);   // pescoço → ombro esq.
    g.bezierCurveTo(158, 360 + o, 140, 392 + o, 142, 440);                                         // ombro esq. arredondado
    g.bezierCurveTo(128, 520, 118, 590, 124, 650);                                                 // braço esq. (frente)
    g.bezierCurveTo(118, 690, 102, 708, 112, 724); g.lineTo(150, 728);                             // mão sobre o joelho
    g.bezierCurveTo(130, 760, 118, 860, 132, 1004); g.lineTo(104, 1012); g.lineTo(108, 1022); g.lineTo(186, 1022);  // canela e pé
    g.bezierCurveTo(182, 900, 190, 800, 214, 752);
    g.lineTo(276, 756); g.bezierCurveTo(286, 820, 284, 920, 290, 1004); g.lineTo(270, 1014); g.lineTo(272, 1022); g.lineTo(346, 1022); // perna dir.
    g.bezierCurveTo(338, 900, 346, 790, 352, 726);
    g.bezierCurveTo(372, 700, 378, 640, 372, 560);                                                // braço dir. por trás
    g.bezierCurveTo(374, 470, 372, 410, 352, 372 + o);                                            // ombro dir.
    g.bezierCurveTo(330, 346 + o, 300, 336 + o, hx + 24, hy + 74);
    g.bezierCurveTo(hx + 20, hy + 60, hx + 16, hy + 52, hx + 14, hy + 46);
    g.closePath(); g.fill();
    // cabeça: crânio + mandíbula aparecendo quando vira + cabelo irregular
    g.save(); g.translate(hx, hy); g.rotate(-0.08 + cab * 0.12);
    g.beginPath(); g.ellipse(0, 0, 44, 55, 0, 0, Math.PI * 2); g.fill();
    if (cab > 0) { g.beginPath(); g.ellipse(30 * cab, 30, 18 + 6 * cab, 15, 0.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(36 * cab, 8, 8, 13, 0, 0, Math.PI * 2); g.fill(); }
    for (const [a, r] of fios) { const ang = Math.PI * (0.85 + a * 1.3); g.beginPath(); g.ellipse(Math.cos(ang) * 40, Math.sin(ang) * 50 - 6, 10 + r * 9, 8 + r * 7, ang, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  let ultima = '';
  function desenhar(cab0, ten0) {
    const cab = +cab0.toFixed(2), ten = +ten0.toFixed(2);   // desenha com o MESMO valor da chave (revisão N4)
    const chave = `${cab}|${ten}`; if (chave === ultima) return; ultima = chave;
    const b = cvB.getContext('2d'), e = cvE.getContext('2d');
    for (const g of [b, e]) { g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    // corpo: escuro com leve volume (mais claro no lado da luz)
    b.save(); b.filter = 'blur(1.4px)'; b.fillStyle = corpo; forma(b, cab, ten); b.restore();
    b.save(); b.globalCompositeOperation = 'source-atop';
    const vol = b.createLinearGradient(lado > 0 ? 380 : 120, 0, lado > 0 ? 180 : 320, 0); vol.addColorStop(0, 'rgba(70,82,104,0.55)'); vol.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = vol; b.fillRect(0, 0, W, H); b.restore();
    // recorte: só a borda do lado da luz (forma menos a forma deslocada para dentro), desfocada
    const tg = cvT.getContext('2d'); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, W, H);
    tg.fillStyle = rimCor; forma(tg, cab, ten);
    tg.save(); tg.globalCompositeOperation = 'destination-out'; tg.translate(-lado * 9, 3); forma(tg, cab, ten); tg.restore();
    e.save(); e.filter = 'blur(2px)'; e.drawImage(cvT, 0, 0); e.restore();
    b.save(); b.globalCompositeOperation = 'source-atop'; b.globalAlpha = 0.9; b.drawImage(cvE, 0, 0); b.restore();
    txB.needsUpdate = txE.needsUpdate = true;
  }
  const alt = s.altura ?? 1.32;
  const mat = new THREE.MeshStandardMaterial({ map: txB, emissiveMap: txE, emissive: new THREE.Color('#ffffff'), emissiveIntensity: s.forca_recorte ?? 0.35, transparent: true, alphaTest: 0.4, roughness: 1, side: THREE.DoubleSide });
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(alt / 2, alt), mat); plano.position.y = alt / 2; plano.castShadow = true;
  plano.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: txB, alphaTest: 0.4 });
  if (s.espelhar) plano.scale.x = -1;
  const g = new THREE.Group(); g.add(plano); g.position.set(...(s.pos ?? [0, 0, 0]));
  let cab = s.cabeca ?? -0.6, ten = 0; desenhar(cab, ten);
  return {
    obj: g, alvos: { cabeca: plano },
    props: { cabeca: (v) => (cab = v), tensao: (v) => (ten = v) },
    tick: (t) => {
      desenhar(cab + 0.03 * ruido(t * 0.8, 2), ten);
      plano.scale.y = 1 + 0.006 * Math.sin(t * 2 * Math.PI / 4.2);            // respiração
    },
    tickCamera: () => {                                                          // depois da câmera do MESMO instante
      if (s.billboard !== false) { const c = ctx.camera.position; g.rotation.y = Math.atan2(c.x - g.position.x, c.z - g.position.z) + rad(s.giro ?? 0); }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Manequim 3D articulado, low poly, sem rosto. Frente = +Z local. Altura ~1,75 m.
// rumo_inicial / rumo_final (graus): direção do corpo antes/depois do caminho. pos/rotY da cena movem o grupo externo.
// props: levantar (0 sentado → 1 em pé), caminho (0..1 ao longo de `pontos` [x,z]), cabeca (-1..1 → ±70° de giro),
//        olhar_baixo (0..1), mao (0..1 estende o braço direito), recuo (0..1 tronco para trás)
export function manequim(ctx, s) {
  const pele = material({ cor: s.cor_cabeca ?? '#3d3f43', rough: 0.9 });
  const roupa = material({ tex: 'tecido', cor: s.cor ?? '#2b2f35', seed: 71, rep: [1, 1] });
  const calca = material({ tex: 'tecido', cor: s.cor_calca ?? '#22252a', seed: 72 });
  const cap = (r, c, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, c, 3, 8), m);
  const grupo = (pai, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); return g; };
  const com = (m, pai, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; pai.add(m); return m; };

  const externo = new THREE.Group();                // posição/rotação/escala da cena (pos, rotY…)
  const raiz = new THREE.Group(); externo.add(raiz); // animação (caminho local ao grupo externo) — revisão N8
  const quadril = grupo(raiz, 0, 0.95, 0);
  com(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), calca), quadril);
  const coluna = grupo(quadril, 0, 0.07, 0);
  const tronco = com(cap(0.15, 0.3, roupa), coluna, 0, 0.24, 0); tronco.scale.set(1.12, 1, 0.72);
  const pescoco = grupo(coluna, 0, 0.52, 0);
  com(cap(0.045, 0.06, pele), pescoco, 0, 0.04, 0);
  const cabeca = grupo(pescoco, 0, 0.1, 0);
  const cr = com(new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), pele), cabeca, 0, 0.1, 0.01); cr.scale.set(0.92, 1.15, 1);
  const cabelo = com(new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), material({ cor: '#141518', rough: 1 })), cabeca, 0, 0.12, -0.01);
  cabelo.rotation.x = rad(-18);
  const braco = (lado) => {
    const ombro = grupo(coluna, lado * 0.205, 0.43, 0);
    com(cap(0.048, 0.22, roupa), ombro, 0, -0.15, 0);
    const cot = grupo(ombro, 0, -0.3, 0);
    com(cap(0.04, 0.2, roupa), cot, 0, -0.13, 0);
    com(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), pele), cot, 0, -0.29, 0).scale.set(0.8, 1.2, 0.6);
    ombro.rotation.z = lado * rad(6);
    return { ombro, cot };
  };
  const perna = (lado) => {
    const anca = grupo(quadril, lado * 0.1, -0.06, 0);
    com(cap(0.07, 0.32, calca), anca, 0, -0.22, 0);
    const joelho = grupo(anca, 0, -0.44, 0);
    com(cap(0.055, 0.33, calca), joelho, 0, -0.21, 0);
    const pe = grupo(joelho, 0, -0.44, 0);
    com(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.25), material({ cor: '#151515' })), pe, 0, -0.01, 0.06);
    return { anca, joelho, pe };
  };
  const B = { e: braco(-1), d: braco(1) }, P = { e: perna(-1), d: perna(1) };

  const pts = (s.pontos ?? [[0, 0], [0, 1]]).map(([x, z]) => [x, 0, z]);
  let compTotal = 0; for (let i = 1; i < pts.length; i++) compTotal += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
  const v = { levantar: s.levantar ?? 1, caminho: 0, caminhoAnt: 0, cabeca: 0, olhar_baixo: 0, mao: 0, recuo: 0 };
  const alturaSentado = s.altura_assento ?? 0.5;

  function pose(t) {
    // posição e direção ao longo do caminho
    const u = v.caminho, p = spline(pts, u), p2 = spline(pts, Math.min(1, u + 0.01)), p1 = spline(pts, Math.max(0, u - 0.01));
    raiz.position.set(p[0], 0, p[2]);
    let dirY = Math.atan2(p2[0] - p1[0], p2[2] - p1[2]);
    if (s.rumo_inicial !== undefined) { // gira do rumo inicial para o rumo do caminho nos primeiros 10% (sem estalo)
      const a0 = rad(s.rumo_inicial); let d = dirY - a0; d = Math.atan2(Math.sin(d), Math.cos(d));
      dirY = a0 + d * EASE.suave(u / 0.1);
    }
    if (s.rumo_final !== undefined) { const a1 = rad(s.rumo_final); let d = a1 - dirY; d = Math.atan2(Math.sin(d), Math.cos(d)); dirY += d * EASE.suave((u - 0.85) / 0.15); }
    raiz.rotation.y = dirY;
    const vel = Math.abs(v.caminho - v.caminhoAnt) * compTotal * ctx.fps;          // m/s
    const A = clamp(vel / 0.9);                                                       // amplitude da passada
    const fase = (u * compTotal) / 1.3 * Math.PI * 2;
    const L = EASE.suave(v.levantar), S = 1 - L;
    // sentar/levantar
    quadril.position.y = lerp(alturaSentado + 0.06, 0.95, L) - A * 0.02 * Math.abs(Math.cos(fase));
    quadril.position.z = S * 0.05;
    const incl = Math.sin(Math.PI * clamp(v.levantar)) * rad(28) * (v.levantar > 0.01 && v.levantar < 0.99 ? 1 : 0);
    coluna.rotation.x = incl - v.recuo * rad(14) + S * rad(6) + A * rad(4);
    for (const [k, lado] of [['e', -1], ['d', 1]]) {
      const sw = Math.sin(fase + (lado > 0 ? Math.PI : 0)) * A;
      P[k].anca.rotation.x = S * -rad(88) + L * (-sw * rad(26));
      P[k].joelho.rotation.x = S * rad(88) + L * Math.max(0, Math.sin(fase + (lado > 0 ? Math.PI : 0) + 0.9)) * A * rad(40);
      P[k].pe.rotation.x = S * 0 + L * -rad(4) * A;
      B[k].ombro.rotation.x = L * (sw * rad(16)) + S * -rad(12);
      B[k].cot.rotation.x = -rad(8) - S * rad(38);
      B[k].ombro.rotation.z = lado * (rad(6) + S * rad(4));
    }
    // mão direita na direção da maçaneta
    B.d.ombro.rotation.x += -v.mao * rad(72); B.d.cot.rotation.x += v.mao * rad(25); B.d.ombro.rotation.z = rad(6) - v.mao * rad(10);
    // respiração e cabeça
    const resp = Math.sin(t * 2 * Math.PI / (4.2 - v.recuo * 1.8));
    tronco.scale.y = 1 + 0.012 * resp; B.e.ombro.position.y = B.d.ombro.position.y = 0.43 + 0.006 * resp;
    cabeca.rotation.y = v.cabeca * rad(70); cabeca.rotation.x = v.olhar_baixo * rad(25) + 0.01 * ruido(t * 0.7, 1);
    pescoco.rotation.y = v.cabeca * rad(12);
  }
  pose(0);
  return {
    obj: externo, ancora: raiz, alvos: { cabeca: cr, mao: B.d.cot },
    props: Object.fromEntries(Object.keys(v).filter((k) => k !== 'caminhoAnt').map((k) => [k, (x, ant) => { v[k] = x; if (k === 'caminho') v.caminhoAnt = ant ?? x; }])),
    tick: (t) => pose(t),
  };
}

// ---------------------------------------------------------------------------------------------
// Humano BAIXADO (Quaternius Universal Base Characters + Universal Animation Library, licença na ficha).
// Proporção adulta real; com sem_rosto=true vira silhueta escura sem olhos (padrão do Breu).
// s.clipes: [{"nome": "Walk_Formal_Loop", "de": "@porta", "ate": "@macaneta", "laco": true}, …] — cruzam-se em 0,3 s.
// O tempo de cada clipe é DEFINIDO a cada quadro (mixer.setTime não é usado; action.time + update(0)) → determinístico.
// Caminho e rumo como no manequim: pontos [x,z], prop caminho (0..1), rumo_inicial/rumo_final; pos/rotY movem o grupo externo.
// Roupa pintada no corpo-base (que vem sem roupa): faixas por altura na pose de ligação (metros do modelo, ~1,77 m).
// traje: {"faixas": [[ate_y, "#cor"], ...] em ordem crescente (acima da última fica a textura original: pescoço e cabeça),
//         "maos": "#cor" (luvas; |x| > maos_x na pose T), "maos_x": 0.62, "brilho": rugosidade 0..1}
function vestir(orig, traje) {
  const m = new THREE.MeshStandardMaterial({ map: orig.map ?? null, color: '#ffffff', roughness: traje.brilho ?? 0.55, metalness: 0 });
  const fx = (traje.faixas ?? []).slice(0, 6);
  const cores = fx.map(([, c]) => new THREE.Color(c)), tetos = fx.map(([y]) => y);
  while (cores.length < 6) { cores.push(new THREE.Color('#ffffff')); tetos.push(-99); }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tetos = { value: tetos }; sh.uniforms.cores = { value: cores };
    sh.uniforms.luva = { value: new THREE.Color(traje.maos ?? '#1a1512') }; sh.uniforms.luvaX = { value: traje.maos ? (traje.maos_x ?? 0.62) : 99 };
    const z = traje.ziper; // opcional: faixa vertical prateada na frente (x≈0, z>0) entre de..ate
    sh.uniforms.zipF = { value: new THREE.Vector3(z ? (z.largura ?? 0.012) : -1, z?.de ?? 0, z?.ate ?? 0) }; sh.uniforms.zipC = { value: new THREE.Color(z?.cor ?? '#d6d7db') };
    sh.vertexShader = 'varying vec3 vLig;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLig = position;');
    sh.fragmentShader = 'varying vec3 vLig; uniform float tetos[6]; uniform vec3 cores[6]; uniform vec3 luva; uniform float luvaX; uniform vec3 zipF; uniform vec3 zipC;\n' +
      sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { bool pintou = false;
          if (abs(vLig.x) > luvaX) { diffuseColor.rgb = luva; pintou = true; }
          if (!pintou && abs(vLig.x) < zipF.x && vLig.z > 0.0 && vLig.y > zipF.y && vLig.y < zipF.z) { diffuseColor.rgb = zipC; pintou = true; }
          for (int i = 0; i < 6; i++) { if (!pintou && vLig.y < tetos[i]) { diffuseColor.rgb = cores[i]; pintou = true; } } }`);
  };
  m.customProgramCacheKey = () => 'traje' + JSON.stringify(traje);
  return m;
}

export function humano(ctx, s) {
  const externo = new THREE.Group(), raiz = new THREE.Group(); externo.add(raiz);
  const corpo = modeloBaixado(s.modelo ?? 'Superhero_Male_FullBody'), anims = modeloBaixado('UAL1_Standard').animacoes;
  const cena = corpo.cena; raiz.add(cena);
  const escuro = new THREE.MeshStandardMaterial({ color: s.cor ?? '#1d2024', roughness: 0.95 });
  cena.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const nomeMat = [].concat(o.material).map((m) => m.name).join(' ');
    if (s.sem_rosto !== false) { if (/Eye/i.test(nomeMat)) o.visible = false; else o.material = escuro; }
    else if (s.sem_olhos && /Eye/i.test(nomeMat)) o.visible = false; // rosto coberto (capuz) sem olhos à mostra
    else if (s.traje && o.name === 'Eyebrows') o.material = new THREE.MeshStandardMaterial({ color: s.cor_cabelo ?? '#0e0f11', roughness: 1 });
    else if (s.traje && !/Eye|Hair/i.test(nomeMat)) o.material = vestir(o.material, s.traje);
  });
  if (s.cabelo) {
    // O cabelo vem com um esqueleto PRÓPRIO de mesmos nomes. Pendurá-lo dentro do corpo fazia a animação achar os ossos
    // do cabelo primeiro (corpo ficava em pose T). Solução: religar cada malha do cabelo aos ossos do CORPO, por nome.
    const ossosCorpo = new Map(); cena.traverse((o) => { if (o.isBone && !ossosCorpo.has(o.name)) ossosCorpo.set(o.name, o); });
    const pai = (() => { let p = null; cena.traverse((o) => { if (o.isSkinnedMesh && !p) p = o.parent; }); return p ?? cena; })();
    const malhas = []; modeloBaixado(s.cabelo).cena.traverse((o) => { if (o.isSkinnedMesh) malhas.push(o); });
    for (const m of malhas) {
      const ossos = m.skeleton.bones.map((b) => ossosCorpo.get(b.name));
      if (ossos.some((b) => !b)) { console.warn('cabelo: osso sem par no corpo'); continue; }
      m.removeFromParent(); m.material = new THREE.MeshStandardMaterial({ color: s.cor_cabelo ?? '#0e0f11', roughness: 1 });
      m.castShadow = true; m.frustumCulled = false; pai.add(m); m.bind(new THREE.Skeleton(ossos, m.skeleton.boneInverses), m.bindMatrix);
    }
  }
  if (s.traje?.saia) { // barra rígida de casaco (tronco de cone aberto, 8 lados), como os casacos de jogo antigo; segue o corpo, não as pernas
    const k = s.traje.saia, [y0, y1] = [k.de ?? 1.0, k.ate ?? 0.48];
    const geo = new THREE.CylinderGeometry(k.raio_cima ?? 0.17, k.raio_baixo ?? 0.3, y0 - y1, k.lados ?? 8, 1, true);
    const barra = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: k.cor ?? '#2e3d2f', roughness: s.traje.brilho ?? 0.55, side: THREE.DoubleSide }));
    barra.position.y = (y0 + y1) / 2; barra.scale.z = k.prof ?? 0.78; barra.castShadow = barra.receiveShadow = true; cena.add(barra);
  }
  const box = new THREE.Box3().setFromObject(cena); const alt = box.max.y - box.min.y;
  if (s.altura) cena.scale.multiplyScalar(s.altura / alt);
  const mixer = new THREE.AnimationMixer(cena);
  const pedidos = (s.clipes ?? [{ nome: 'Idle_Loop', de: 0, laco: true }]).map((c) => ({ ...c, de: ctx.T(c.de ?? 0), ate: c.ate === undefined ? Infinity : ctx.T(c.ate) }));
  const acoes = pedidos.map((p) => {
    const clip = anims.find((a) => a.name === p.nome); if (!clip) throw new Error(`animação inexistente: ${p.nome}`);
    const a = mixer.clipAction(clip.clone(), cena); a.play(); a.setEffectiveWeight(0); a.paused = true; return { p, a, dur: clip.duration };
  });
  const pts = (s.pontos ?? [[0, 0], [0, 0.001]]).map(([x, z]) => [x, 0, z]);
  let comp = 0; for (let i = 1; i < pts.length; i++) comp += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
  let u = 0;
  const FADE = 0.3;
  // Mãos em alvos (IK analítico de 2 ossos, 04/12, Terminal na mata): "maos": {"l": [x,y,z], "r": [x,y,z]} em metros no
  // espaço do ator (frente = +z, esquerda dela = +x, chão = 0); "cotovelo": direção do cotovelo [x,y,z] (padrão para baixo
  // e para fora); "bater": {"amp": m, "hz": [l, r]} = toques de tecla (sobe e desce |sin| com pausas); "de"/"ate" opcionais.
  const maos = s.maos ? { ...s.maos, ossos: ['l', 'r'].map((k) => ({ k, sup: cena.getObjectByName(`upperarm_${k}`), inf: cena.getObjectByName(`lowerarm_${k}`), mao: cena.getObjectByName(`hand_${k}`) })).filter((o) => o.sup && o.inf && o.mao && s.maos[o.k]) } : null;
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), VT = new THREE.Vector3(), VP = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
  const girarPara = (osso, de, para) => { // gira o osso (no mundo) para que a direção 'de' vire 'para'
    Q1.setFromUnitVectors(de.normalize(), para.normalize()); osso.getWorldQuaternion(Q2); Q2.premultiply(Q1);
    const pai = osso.parent; pai.getWorldQuaternion(Q1); osso.quaternion.copy(Q1.invert().multiply(Q2)); osso.updateMatrixWorld(true); };
  function alcancar(t) {
    const m = maos, w = clamp((t - (m.de ?? -1e9)) / 0.3) * clamp(((m.ate ?? 1e9) - t) / 0.3); if (w <= 0) return;
    externo.updateMatrixWorld(true);
    for (const o of m.ossos) {
      const hz = m.bater?.hz?.[o.k === 'l' ? 0 : 1] ?? 5, fase = o.k === 'l' ? 0 : 0.37;
      const pausa = 0.5 + 0.5 * Math.sin(t * 0.9 + fase * 7) > 0.18 ? 1 : 0.15; // de vez em quando para
      const toque = m.bater ? (m.bater.amp ?? 0.025) * Math.abs(Math.sin((t * hz + fase) * Math.PI)) * pausa : 0;
      const alvo = m[o.k];
      VT.set(alvo[0] + Math.sin(t * 0.7 + fase * 5) * 0.015, alvo[1] + toque, alvo[2]); raiz.localToWorld(VT);
      o.sup.getWorldPosition(V1); o.inf.getWorldPosition(V2); o.mao.getWorldPosition(V3);
      const L1 = V1.distanceTo(V2), L2 = V2.distanceTo(V3);
      const dir = VT.clone().sub(V1); const d = Math.min(dir.length(), (L1 + L2) * 0.995); dir.normalize();
      const pol = m.cotovelo ?? (o.k === 'l' ? [0.6, -1, -0.3] : [-0.6, -1, -0.3]);
      VP.set(...pol).applyQuaternion(raiz.getWorldQuaternion(new THREE.Quaternion()));
      VP.sub(dir.clone().multiplyScalar(VP.dot(dir))).normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const cot = V1.clone().addScaledVector(dir, a).addScaledVector(VP, h);
      const q0 = o.sup.quaternion.clone(), q1 = o.inf.quaternion.clone();
      girarPara(o.sup, V2.clone().sub(V1), cot.clone().sub(V1));
      o.inf.getWorldPosition(V2); o.mao.getWorldPosition(V3);
      girarPara(o.inf, V3.clone().sub(V2), VT.clone().sub(V2));
      if (w < 1) { o.sup.quaternion.slerpQuaternions(q0, o.sup.quaternion.clone(), w); o.inf.quaternion.slerpQuaternions(q1, o.inf.quaternion.clone(), w); }
    }
  }
  const ajustes = (s.ajustes ?? []).map((a) => ({ ...a, no: cena.getObjectByName(a.osso) })).filter((a) => {
    if (!a.no) console.warn(`ajuste: osso inexistente ${a.osso}`); return !!a.no; });
  return {
    obj: externo, ancora: raiz, alvos: { cabeca: cena.getObjectByName('head') ?? cena },
    props: { caminho: (v) => (u = v) },
    tick: (t) => {
      const p = spline(pts, u), p2 = spline(pts, Math.min(1, u + 0.01)), p1 = spline(pts, Math.max(0, u - 0.01));
      raiz.position.set(p[0], 0, p[2]);
      let dirY = Math.atan2(p2[0] - p1[0], p2[2] - p1[2]);
      if (s.rumo_inicial !== undefined) { const a0 = rad(s.rumo_inicial); let d = dirY - a0; d = Math.atan2(Math.sin(d), Math.cos(d)); dirY = a0 + d * EASE.suave(u / 0.1); }
      if (s.rumo_final !== undefined) { const a1 = rad(s.rumo_final); let d = a1 - dirY; d = Math.atan2(Math.sin(d), Math.cos(d)); dirY += d * EASE.suave((u - 0.85) / 0.15); }
      raiz.rotation.y = dirY;
      // pesos com cruzamento suave; tempo local de cada clipe definido diretamente
      let soma = 0;
      const ws = acoes.map(({ p }) => { const w = clamp((t - p.de) / FADE + 1) * clamp((p.ate - t) / FADE); soma += w; return w; });
      acoes.forEach(({ p, a, dur }, i) => {
        const local = Math.max(0, t - p.de);
        a.time = p.laco ? local % dur : Math.min(local, dur - 1e-3);
        a.setEffectiveWeight(soma > 0 ? ws[i] / soma : (i === 0 ? 1 : 0));
      });
      mixer.update(0);
      // ajustes por osso por cima do clipe (04/12, Terminal na mata: digitar sem clipe próprio). Opcional:
      // "ajustes": [{"osso": "lowerarm_l", "rot": [x,y,z] graus, "oscila": [[x,y,z] graus, hz, fase], "bater": true, "de": s, "ate": s}]
      // oscila soma rot + amp·sin; com "bater" vira |sin| (toque de tecla). Fora de [de, ate] o ajuste some em 0,3 s.
      for (const a of ajustes) {
        const w = clamp((t - (a.de ?? -1e9)) / 0.3) * clamp(((a.ate ?? 1e9) - t) / 0.3);
        if (w <= 0) continue;
        let o = 0; if (a.oscila) { const sn = Math.sin((t * a.oscila[1] + (a.oscila[2] ?? 0)) * Math.PI * 2); o = a.bater ? Math.abs(sn) : sn; }
        const r0 = a.rot ?? [0, 0, 0], amp = a.oscila?.[0] ?? [0, 0, 0];
        AJ_E.set(rad((r0[0] + amp[0] * o) * w), rad((r0[1] + amp[1] * o) * w), rad((r0[2] + amp[2] * o) * w));
        a.no.quaternion.multiply(AJ_Q.setFromEuler(AJ_E));
      }
      if (maos) alcancar(t);
    },
  };
}

export const ATORES = { carta2d, manequim, humano };
