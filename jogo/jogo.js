// Jogo de dioramas — protótipo só por diversão (Claude, 04/12/2026).
// Mapa feito de dioramas do studio3d (peças do motor, sem cópia). O diorama onde o boneco está fica no centro, em destaque
// (os outros afundam um pouco); ao atravessar a ponte para outro, a câmera desliza e a luz muda para o clima dele.
// M (ou roda do mouse) sobe a câmera e mostra o mapa inteiro. Abertura: os lotes caem um a um e se montam
// (ideia do "christmas-village", loktar00/llm-test-pages — só a ideia; o repo não tem licença).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { configurarMateriais } from '../motor/materiais.js';
import { OBJETOS } from '../motor/objetos.js';
import { ATORES } from '../motor/atores.js';
import { criarLuz } from '../motor/luz.js';
import { CLIMA } from '../motor/clima.js';
import { construirAcoes } from '../motor/acoes.js';
import { Pos } from '../motor/pos.js';
import { coletar, precarregar, modelo } from '../motor/recursos.js';
import { mesclar, trilha, ruidoF, rad, clamp, lerp } from '../motor/util.js';

// Modo LIVRE (versão publicada, window.JOGO_LIVRE ou ?livre): só peças próprias do motor, sem os bonecos da Quaternius
// (a licença atual deles proíbe redistribuir os arquivos). Herói e NPCs viram o 'manequim' procedural do motor.
const LIVRE = !!(globalThis.JOGO_LIVRE || new URLSearchParams(location.search).has('livre'));
const S = 14;               // passo da grade (bloco 10 m + 4 m de ponte)
const LOTES = [
  { id: 'cemiterio', nome: 'Cemitério da Capela', cena: '../cenas/claude-cemiterio-diorama.json', grade: [0, 0], fundo: '#07090e',
    ignorar: ['nevoa', 'corvos', 'aparicao', 'capela'],
    extras: [{ tipo: 'cap_interior', id: 'interior', origem: [2.6, 3.0, 2.7], pedestal: false, corte: 0.55, fileiras: 3, altar_fundo: 1.6,
      livro_escala: 0.9, primeira_sem_encosto: true, votivas_z: -0.2, largura: 3.2, fundo: 4.0, altura: 2.5 }],
    entrar: { casca: 'capela', dentro: 'interior', ret: [1.0, 0.7, 4.2, 4.75] } },        // telhado some ao entrar
  { id: 'natal', nome: 'Vila de Natal', cena: '../cenas/claude-natal-diorama.json', grade: [0, 1], fundo: '#0b1226',
    ignorar: ['neve', 'treno', 'peixes'] },
  { id: 'pedreira', nome: 'Pedreira', cena: '../cenas/claude-pedreira-diorama.json', grade: [1, 1], fundo: '#1f353b', cy: 4.6,
    ignorar: ['passaro', 'copa', 'arbusto_torre', 'samambaias', 'heras', 'toalha1', 'toalha2', 'balanco'], agua: ['agua'] },
];
const PONTES = [['cemiterio', 'natal'], ['natal', 'pedreira']];
const INICIO = { lote: 'natal' };

const $ = (id) => document.getElementById(id);
const json = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`não achei ${url}`); return r.json(); };
async function carregarCena(url) {
  let c = await json(url);
  if (c.base) { const b = await carregarCena(new URL(c.base, location.origin + url).pathname); delete c.base; c = mesclar(b, c); }
  return c;
}
const amortecer = (k, dt) => 1 - Math.exp(-k * dt);

// Destaque: fora do retângulo do lote ativo, a cor escurece e perde saturação (uniformes compartilhados por todos os
// materiais). Também impede que o sol de um diorama de dia estoure a neve do vizinho de noite.
const FOCO = { uFocoRet: { value: new THREE.Vector4(0, 0, 10, 10) }, uFocoEsc: { value: 0 } };
function focar(m) {
  if (!m || m.userData.focado || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial)) return;
  m.userData.focado = true;
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    antes?.call(this, sh, r);
    Object.assign(sh.uniforms, FOCO);
    sh.vertexShader = 'varying vec3 vFocoW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFocoW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vFocoW;\nuniform vec4 uFocoRet;\nuniform float uFocoEsc;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>
      { vec2 d = max(max(uFocoRet.xy - vFocoW.xz, vFocoW.xz - uFocoRet.zw), 0.0); float fora = smoothstep(0.0, 1.5, max(d.x, d.y)) * uFocoEsc;
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lum) * vec3(0.55, 0.62, 0.8), fora * 0.6) * (1.0 - 0.72 * fora); }`);
  };
  m.customProgramCacheKey = () => (chave ? chave.call(m) : '') + '|foco';
  m.needsUpdate = true;
}

async function iniciar() {
  // ---------- renderer ----------
  const canvas = $('c');
  let W = innerWidth, H = innerHeight;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b1226');
  const camera = new THREE.PerspectiveCamera(20, W / H, 0.5, 600); scene.add(camera);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.1;

  const estilo = await json('../estilos/lab/diorama-natal.json');
  configurarMateriais(estilo.materiais);
  const cenas = await Promise.all(LOTES.map((l) => carregarCena(l.cena)));
  if (LIVRE) for (const c of cenas) c.atores = (c.atores ?? []).map((a) => a.tipo !== 'humano' ? a : { ...a, tipo: 'manequim', cor: a.traje?.faixas?.[2]?.[1] ?? '#3a3f48', cor_calca: a.traje?.faixas?.[0]?.[1] ?? '#22252a' });
  const lista = [];   // tudo com tick
  const ctxBase = {
    scene, camera, fps: 30, W, H, estilo, debug: false, multLuz: 1, sombraRes: 1024,
    vento: (t) => 0.4 * (0.55 + 0.45 * ruidoF(t * 0.25, 77)),
  };

  // ---------- recursos baixados (texturas, bonecos) ----------
  const pedidos = coletar(cenas);
  if (!LIVRE) { pedidos.mod.add('Superhero_Male_FullBody'); pedidos.mod.add('UAL1_Standard'); }
  await precarregar(pedidos, renderer);

  // ---------- lotes ----------
  const lotes = [];
  for (const [i, L] of LOTES.entries()) {
    const cena = cenas[i], grupo = new THREE.Group(), base = new THREE.Vector3(L.grade[0] * S, 0, L.grade[1] * S);
    grupo.position.copy(base); scene.add(grupo);
    const entidades = {}, ents = [];
    const ancoras = { ...(cena.ancoras_padrao ?? {}) };
    for (const [n, a] of Object.entries(cena.ancoras ?? {})) if (typeof a === 'number') ancoras[n] = a;
    const T = (x) => { if (typeof x === 'number') return x; const m = /^@([^.+\-]+)(?:\.fim)?([+-][\d.]+)?$/.exec(String(x)); return m ? (ancoras[m[1]] ?? 0) + (m[2] ? +m[2] : 0) : 0; };
    const ctx = {
      ...ctxBase, scene: grupo, T, entidades, luzes: {},
      registrar(id, ent) { if (id) entidades[id] = ent; ents.push(ent); if (ent.luz && id) ctx.luzes[id] = ent.luz; return ent; },
      posicionar(obj, s) { if (s.pos) obj.position.set(...s.pos); if (s.rotY) obj.rotation.y = rad(s.rotY); if (s.rotX) obj.rotation.x = rad(s.rotX); if (s.rotZ) obj.rotation.z = rad(s.rotZ); if (s.escala) obj.scale.setScalar(s.escala); },
      criarObjeto(s, pai = grupo) {
        const f = OBJETOS[s.tipo]; if (!f) throw new Error(`objeto desconhecido: ${s.tipo}`);
        const ent = f(ctx, s); ctx.posicionar(ent.obj, s); pai.add(ent.obj);
        ent.obj.traverse((o) => { o.userData.ent = s.id; });
        return ctx.registrar(s.id, ent);
      },
      alvoMundo(ref) { const [id, a] = ref.replace(/^obj:/, '').split('.'); const e = entidades[id]; const o = a ? e?.alvos?.[a] : e?.obj; o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); },
    };
    ctx.clima = Object.fromEntries(Object.entries(CLIMA).map(([k, f]) => [k, (s) => f(ctx, s)]));
    for (const s of cena.objetos ?? []) ctx.criarObjeto(s);
    for (const s of L.extras ?? []) ctx.criarObjeto(s);
    // luzes: a que tem sombra vira o "sol" global (uma sombra só no jogo); as outras ficam no lote com peso
    let sol = null; const luzes = [];
    for (const s of cena.luzes ?? []) {
      if (s.sombra && s.tipo === 'direcional' && !sol) { sol = s; continue; }
      const ent = criarLuz(ctx, { ...s, sombra: false }); grupo.add(ent.obj); if (ent.luz.target) grupo.add(ent.luz.target);
      luzes.push(ent); ctx.registrar(null, ent);
    }
    for (const s of cena.atores ?? []) { const ent = ATORES[s.tipo](ctx, s); ctx.posicionar(ent.obj, s); grupo.add(ent.obj); ctx.registrar(s.id, ent); }
    for (const s of cena.clima ?? []) { const ent = CLIMA[s.tipo](ctx, s); if (!ent.obj.parent) grupo.add(ent.obj); ctx.registrar(s.id, ent); }
    let acoes = []; try { acoes = construirAcoes(ctx, cena.acoes, cena.curvas); } catch (e) { console.warn(L.id, 'ações ignoradas:', e.message); }
    // sombras: só o sol global projeta (limite de texturas por material)
    grupo.traverse((o) => { if (o.isLight && o.castShadow) o.castShadow = false; });
    // malhas que bloqueiam/sustentam o boneco
    const solidos = [];
    grupo.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh && o.count > 200) return;
      const id = o.userData.ent; if (!id || (L.ignorar ?? []).includes(id)) return;
      const m = [].concat(o.material)[0]; if (m?.transparent && (m.opacity ?? 1) < 0.6 && !(L.agua ?? []).includes(id)) return;
      solidos.push(o);
    });
    lotes.push({ ...L, cena, grupo, base, entidades, ents, luzes, sol, acoes, solidos, duracao: +cena.duracao || 48, peso: i === 0 ? 1 : 0, alvoY: 0, y: 0 });
    for (const e of ents) lista.push(e);
  }
  const porId = Object.fromEntries(lotes.map((l) => [l.id, l]));
  const centro = (l) => l.base.clone().add(new THREE.Vector3(5, l.cy ?? 3.2, 5));

  // ---------- chão/colisão ----------
  const ray = new THREE.Raycaster();
  const visivel = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  let pontesSolidas = [];
  const alvosDe = (l) => (l ? l.solidos.concat(pontesSolidas) : pontesSolidas);
  function chao(x, z, yDe, lote, alcance = 4) {     // altura do chão sob (x,z), procurando de yDe para baixo
    ray.set(new THREE.Vector3(x, yDe, z), new THREE.Vector3(0, -1, 0)); ray.far = alcance;
    for (const h of ray.intersectObjects(alvosDe(lote), false)) {
      if (!visivel(h.object) && !h.object.userData.ent?.startsWith('interior')) continue;
      if ((lote?.agua ?? []).includes(h.object.userData.ent)) return { y: h.point.y, agua: true };
      return { y: h.point.y };
    }
    return null;
  }
  function bate(p, dir, dist, lote) {
    for (const alt of [0.5, 1.0]) {   // acima do degrau máximo (0,45), senão borda baixa vira parede
      ray.set(new THREE.Vector3(p.x, p.y + alt, p.z), dir); ray.far = dist;
      if (ray.intersectObjects(alvosDe(lote), false).some((h) => visivel(h.object) || h.object.userData.ent?.startsWith('interior'))) return true;
    }
    return false;
  }

  // ---------- pontes (posição achada pelo chão real das duas bordas) ----------
  scene.updateMatrixWorld(true);
  const madeira = new THREE.MeshStandardMaterial({ color: '#5a3f28', roughness: 0.9 }), corda = new THREE.MeshStandardMaterial({ color: '#2b2016', roughness: 1 });
  const grupoPontes = new THREE.Group(); scene.add(grupoPontes);
  const pontes = [];
  for (const [a, b] of PONTES) {
    const A = porId[a], B = porId[b];
    const dx = Math.sign(B.grade[0] - A.grade[0]), dz = Math.sign(B.grade[1] - A.grade[1]);   // eixo da ponte
    let melhor = null;
    // dá para andar 2,0 m para dentro a partir da cabeceira? (mesmas regras do boneco: degrau 0,45, parede, água)
    // Era 2,2 m (9 passos): no Three 0.187 a ponte cemitério→Natal caía fora por arredondamento no último passo (04/12).
    const andavel = (L, p0, sx, sz) => {
      const q = p0.clone(), d = new THREE.Vector3(sx, 0, sz);
      for (let k = 0; k < 8; k++) {
        if (bate(q, d, 0.25 + 0.22, L)) return false;
        const h = chao(q.x + sx * 0.25, q.z + sz * 0.25, q.y + 0.5, L, 1.6);
        if (!h || h.agua || h.y > q.y + 0.45) return false;
        q.set(q.x + sx * 0.25, h.y, q.z + sz * 0.25);
      }
      return true;
    };
    for (let u = 1.5; u <= 9.01; u += 0.25) {
      const ponto = (L, borda, dentro) => dx ? new THREE.Vector3(L.base.x + borda + dentro, 0, L.base.z + u) : new THREE.Vector3(L.base.x + u, 0, L.base.z + borda + dentro);
      const pa = [ponto(A, 10, -0.4), ponto(A, 10, -1.6)], pb = [ponto(B, 0, 0.4), ponto(B, 0, 1.6)];
      const ha = pa.map((p) => chao(p.x, p.z, 12, A, 14)), hb = pb.map((p) => chao(p.x, p.z, 12, B, 14));
      if ([...ha, ...hb].some((h) => !h || h.agua)) continue;
      const plano = Math.abs(ha[0].y - ha[1].y) + Math.abs(hb[0].y - hb[1].y);
      if (plano > 0.12) continue;
      if (!andavel(A, pa[0].clone().setY(ha[0].y), -dx, -dz) || !andavel(B, pb[0].clone().setY(hb[0].y), dx, dz)) continue;
      const nota = plano * 4 + Math.abs(ha[0].y - hb[0].y) * 0.3 + Math.abs(u - 5) * 0.15;
      if (!melhor || nota < melhor.nota) melhor = { nota, u, pa: pa[0].setY(ha[0].y), pb: pb[0].setY(hb[0].y) };
    }
    if (!melhor) { console.warn('sem lugar para ponte', a, b); continue; }
    const ini = melhor.pa.clone().addScaledVector(new THREE.Vector3(dx, 0, dz), -0.5), fim = melhor.pb.clone().addScaledVector(new THREE.Vector3(dx, 0, dz), 0.5);
    const comp = ini.distanceTo(fim), g = new THREE.Group(); g.position.copy(ini).lerp(fim, 0.5); g.lookAt(fim);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, comp), madeira); tab.position.y = -0.06; tab.castShadow = tab.receiveShadow = true; g.add(tab);
    const nT = Math.round(comp / 0.36);
    for (let k = 0; k < nT; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.3), madeira); r.position.set(0, 0.0, -comp / 2 + (k + 0.5) * comp / nT); r.rotation.y = (k % 3 - 1) * 0.02; r.castShadow = r.receiveShadow = true; g.add(r); }
    for (const lado of [-0.74, 0.74]) {
      for (let k = 0; k <= 4; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.08), corda); p.position.set(lado, 0.37, -comp / 2 + k * comp / 4); p.castShadow = true; g.add(p); }
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, comp), corda); c.position.set(lado, 0.72, 0); g.add(c);
    }
    grupoPontes.add(g); pontes.push({ a: A, b: B, g, ini, fim, meio: ini.clone().lerp(fim, 0.5), eixo: new THREE.Vector3(dx, 0, dz) });
  }
  scene.updateMatrixWorld(true);
  pontesSolidas = []; grupoPontes.traverse((o) => { if (o.isMesh) pontesSolidas.push(o); });

  // ---------- boneco ----------
  const ctxBoneco = { ...ctxBase, T: (x) => (typeof x === 'number' ? x : 0) };
  const boneco = new THREE.Group(); scene.add(boneco);
  let animar;   // (dt, vel 0..2, passo em metros) a cada quadro
  if (LIVRE) {  // manequim do motor: a passada sai da distância andada (caminho reto longo, raiz presa na origem)
    const LONGO = 10000, m = ATORES.manequim(ctxBoneco, { pontos: [[0, 0], [0, LONGO]], cor: '#6b2e24', cor_calca: '#121110', cor_cabeca: '#c9a27e' });
    m.obj.scale.setScalar(1.45 / 1.75); boneco.add(m.obj);
    let dist = 0, t = 0;
    animar = (dt, vel, passo) => { const ant = (dist % LONGO) / LONGO; dist += passo; t += dt;
      m.props.caminho((dist % LONGO) / LONGO, ant); m.tick(t); m.ancora.position.set(0, 0, 0); m.ancora.rotation.y = 0; };
  } else {
    const corpo = ATORES.humano(ctxBoneco, { modelo: 'Superhero_Male_FullBody', sem_rosto: false, sem_olhos: true, altura: 1.45,
      traje: { faixas: [[0.1, '#121110'], [0.92, '#3a2f25'], [1.5, '#6b2e24'], [2.3, '#121211']], maos: '#1a1612', brilho: 0.9,
        saia: { de: 1.05, ate: 0.5, cor: '#6b2e24', raio_cima: 0.17, raio_baixo: 0.27 } } });
    const pele = corpo.ancora.children[0]; boneco.add(pele);
    const mixer = new THREE.AnimationMixer(pele), clipes = modelo('UAL1_Standard').animacoes;
    const clipe = (...nomes) => { for (const n of nomes) { const c = clipes.find((a) => a.name === n); if (c) return c; } return null; };
    const anim = { parado: clipe('Idle_Loop'), andar: clipe('Walk_Loop'), correr: clipe('Jog_Fwd_Loop', 'Sprint_Loop', 'Walk_Loop') };
    const acao = Object.fromEntries(Object.entries(anim).map(([k, c]) => { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(k === 'parado' ? 1 : 0); return [k, a]; }));
    animar = (dt, vel) => { acao.parado.setEffectiveWeight(clamp(1 - vel)); acao.andar.setEffectiveWeight(clamp(1 - Math.abs(vel - 1))); acao.correr.setEffectiveWeight(clamp(vel - 1)); mixer.update(dt); };
  }
  const lanterna = new THREE.PointLight('#ffc98a', 1.6, 4.5, 2); lanterna.position.set(0.3, 1.5, 0.4); boneco.add(lanterna);

  const jog = { pos: new THREE.Vector3(), rumo: 0, vel: 0, lote: porId[INICIO.lote], dentro: false };
  { // lugar inicial: o ponto andável mais perto do meio do lote
    const L = jog.lote; let achou = false;
    for (let r = 0; r < 5 && !achou; r += 0.5) for (let a = 0; a < Math.PI * 2 && !achou; a += 0.5) {
      const x = L.base.x + 6 + Math.cos(a) * r, z = L.base.z + 7.5 + Math.sin(a) * r, h = chao(x, z, 12, L, 14);
      if (h && !h.agua && h.y < 5) { jog.pos.set(x, h.y, z); achou = true; }
    }
  }
  boneco.position.copy(jog.pos);

  scene.traverse((o) => { if (o.isMesh || o.isPoints) [].concat(o.material).forEach(focar); });

  // ---------- sol global (a única sombra), cor/direção do lote ativo ----------
  const sol = new THREE.DirectionalLight('#ffffff', 1); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096);
  sol.shadow.bias = -0.0015; sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 90 });
  scene.add(sol, sol.target);
  const solCor = new THREE.Color(), tmpC = new THREE.Color(), solPos = new THREE.Vector3(), solAlvo = new THREE.Vector3();

  // ---------- pós (bloom, grão leve) ----------
  let pos = new Pos(renderer, W, H, { ...(estilo.pos ?? {}), msaa: 4 }); await pos.ready;

  // ---------- interface ----------
  const faixa = $('faixa'); let faixaAte = 0;
  const mostrarNome = (l) => { faixa.textContent = l.nome; faixa.classList.add('on'); faixaAte = performance.now() + 2600; };
  const rotulos = lotes.map((l) => { const d = document.createElement('div'); d.className = 'rotulo'; document.body.appendChild(d); return d; });

  // ---------- controles ----------
  const tecla = {};
  let mapa = true, abertura = 0;   // começa no mapa, durante a montagem
  addEventListener('keydown', (e) => { tecla[e.code] = true; if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); if (abertura > 3.2) mapa = !mapa; } });
  addEventListener('keyup', (e) => { tecla[e.code] = false; });
  addEventListener('wheel', (e) => { if (abertura > 3.2) mapa = e.deltaY > 0; }, { passive: true });
  addEventListener('blur', () => { for (const k in tecla) tecla[k] = false; });
  addEventListener('resize', () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    pos = new Pos(renderer, W, H, { ...(estilo.pos ?? {}), msaa: 4 });
  });

  // ---------- câmera ----------
  const DIR_LOTE = new THREE.Vector3(23.9, 23.3, 32.3).normalize(), DIR_MAPA = new THREE.Vector3(0.55, 1.35, 0.85).normalize();
  const caixaMundo = new THREE.Box3(); for (const l of lotes) { caixaMundo.expandByPoint(l.base); caixaMundo.expandByPoint(l.base.clone().add(new THREE.Vector3(10, 0, 10))); }
  const centroMundo = caixaMundo.getCenter(new THREE.Vector3()).setY(3.2);
  const distPara = (altura, largura) => Math.max(altura, largura / camera.aspect) / (2 * Math.tan(rad(camera.fov / 2)));
  const camAlvo = new THREE.Vector3().copy(centroMundo), camPos = new THREE.Vector3();
  let camDist = distPara(30, 40), camDir = DIR_MAPA.clone();
  camPos.copy(camAlvo).addScaledVector(camDir, camDist);

  // ---------- laço ----------
  const relogio = new THREE.Clock(); let tempo = 0;
  $('carregando').classList.add('sai');
  const frente = new THREE.Vector3(), lado = new THREE.Vector3(), quer = new THREE.Vector3(), novo = new THREE.Vector3();

  function trocarLote(l) { if (l === jog.lote) return; jog.lote = l; mostrarNome(l); }
  function loteEm(x, z) { for (const l of lotes) if (x >= l.base.x - 1 && x <= l.base.x + 11 && z >= l.base.z - 1 && z <= l.base.z + 11) return l; return null; }

  function quadro() {
    const dt = Math.min(relogio.getDelta(), 0.05); tempo += dt; abertura += dt;
    // --- abertura: os lotes caem um a um e se montam ---
    lotes.forEach((l, i) => {
      const t0 = 0.25 + i * 0.55, u = clamp((abertura - t0) / 0.9);
      const queda = u >= 1 ? 0 : (1 - u) ** 3 * 30 - Math.sin(u * Math.PI) * 0.0;
      const destaque = !mapa && abertura > 3.2 && l !== jog.lote ? -1.4 : 0;
      l.alvoY = destaque; l.y = lerp(l.y, l.alvoY, amortecer(5, dt));
      l.grupo.position.y = (u < 1 ? queda : 0) + l.y; l.grupo.visible = u > 0;
    });
    grupoPontes.visible = abertura > 2.0; grupoPontes.scale.setScalar(clamp((abertura - 2.0) / 0.5, 0.001, 1));
    if (abertura > 3.2 && abertura - dt <= 3.2) { mapa = false; mostrarNome(jog.lote); }

    // --- boneco ---
    let movendo = 0; const px = jog.pos.x, pz = jog.pos.z;
    if (!mapa && abertura > 3.2) {
      camera.getWorldDirection(frente); frente.y = 0; frente.normalize(); lado.crossVectors(frente, new THREE.Vector3(0, 1, 0));
      quer.set(0, 0, 0);
      if (tecla.KeyW || tecla.ArrowUp) quer.add(frente); if (tecla.KeyS || tecla.ArrowDown) quer.sub(frente);
      if (tecla.KeyD || tecla.ArrowRight) quer.add(lado); if (tecla.KeyA || tecla.ArrowLeft) quer.sub(lado);
      if (jog.piloto?.dir) quer.copy(jog.piloto.dir).setY(0);   // piloto automático (gravação de vídeo, ?dbg=1)
      if (quer.lengthSq() > 0) {
        quer.normalize(); const corre = tecla.ShiftLeft || tecla.ShiftRight || jog.piloto?.corre, v = corre ? 3.4 : 1.5;
        movendo = corre ? 2 : 1;
        const alvoRumo = Math.atan2(quer.x, quer.z); let d = alvoRumo - jog.rumo; d = Math.atan2(Math.sin(d), Math.cos(d)); jog.rumo += d * amortecer(12, dt);
        const lote = loteEm(jog.pos.x, jog.pos.z) ?? jog.lote, passo = v * dt;
        const tentar = (dir) => {
          novo.copy(jog.pos).addScaledVector(dir, passo);
          if (bate(jog.pos, dir, passo + 0.22, lote)) return false;
          const h = chao(novo.x, novo.z, jog.pos.y + 0.5, loteEm(novo.x, novo.z) ?? lote, 1.6);
          if (!h || h.agua || h.y > jog.pos.y + 0.45) return false;
          jog.pos.set(novo.x, h.y, novo.z); return true;
        };
        // desliza na parede: tenta direto, depois só um eixo
        if (!tentar(quer)) { const ax = new THREE.Vector3(Math.sign(quer.x), 0, 0), az = new THREE.Vector3(0, 0, Math.sign(quer.z)); if (!(quer.x && tentar(ax))) quer.z && tentar(az); }
      }
      // mudou de lote ao passar do meio da ponte
      for (const p of pontes) {
        const s = novo.copy(jog.pos).sub(p.meio).dot(p.eixo);
        const perto = jog.pos.distanceTo(p.meio) < p.ini.distanceTo(p.fim) / 2 + 1.2;
        if (perto) trocarLote(s > 0 ? p.b : p.a);
      }
    }
    // entrar em prédio: a casca (telhado e paredes) some e o interior aparece
    for (const l of lotes) if (l.entrar) {
      const [x0, z0, x1, z1] = l.entrar.ret, lx = jog.pos.x - l.base.x, lz = jog.pos.z - l.base.z;
      const dentro = jog.lote === l && lx > x0 && lx < x1 && lz > z0 && lz < z1;
      if (l.entidades[l.entrar.casca]) l.entidades[l.entrar.casca].obj.visible = !dentro;
      if (l.entidades[l.entrar.dentro]) l.entidades[l.entrar.dentro].obj.visible = dentro;
      jog.dentro = dentro;
    }
    jog.vel = lerp(jog.vel, movendo, amortecer(8, dt));
    const andou = Math.hypot(jog.pos.x - px, jog.pos.z - pz);
    animar(dt, jog.vel, andou);
    boneco.position.copy(jog.pos); boneco.rotation.y = jog.rumo;
    boneco.visible = abertura > 3.0;

    // --- clima: pesos dos lotes, cor do fundo, sol ---
    for (const l of lotes) l.peso = lerp(l.peso, l === jog.lote ? 1 : 0, amortecer(2.2, dt));
    scene.background.set('#000000'); solCor.set('#000000'); let solI = 0; solPos.set(0, 0, 0); solAlvo.set(0, 0, 0);
    for (const l of lotes) {
      scene.background.r += tmpC.set(l.fundo).r * l.peso; scene.background.g += tmpC.g * l.peso; scene.background.b += tmpC.b * l.peso;
      for (const e of l.luzes) e.props.intensidade(l.peso);
      if (l.sol) {
        tmpC.set(l.sol.cor ?? '#ffffff'); solCor.r += tmpC.r * l.peso; solCor.g += tmpC.g * l.peso; solCor.b += tmpC.b * l.peso;
        solI += (l.sol.intensidade ?? 1) * l.peso;
        solPos.addScaledVector(new THREE.Vector3(...l.sol.pos).sub(new THREE.Vector3(...(l.sol.alvo ?? [5, 3, 5]))).normalize(), l.peso);
      }
    }
    const foco = mapa ? centroMundo : centro(jog.lote);
    solAlvo.copy(foco); sol.target.position.copy(solAlvo); sol.position.copy(solAlvo).addScaledVector(solPos.normalize(), 40);
    sol.color.copy(solCor); sol.intensity = solI;
    const A = mapa ? 22 : 9; if (sol.shadow.camera.right !== A) { Object.assign(sol.shadow.camera, { left: -A, right: A, top: A, bottom: -A }); sol.shadow.camera.updateProjectionMatrix(); }

    // --- tempo de cada diorama (laço na duração da cena) ---
    for (const l of lotes) {
      const t = tempo % l.duracao;
      for (const tr of l.acoes) tr.ent.props[tr.prop](trilha(tr.chaves, t), trilha(tr.chaves, t - 1 / 30));
      for (const e of l.ents) e.tick?.(t);
    }
    // --- câmera: lote ativo no centro; mapa = sobe e mostra tudo ---
    const alvo = mapa ? centroMundo : centro(jog.lote).lerp(jog.pos, 0.18);
    const dirQ = mapa ? DIR_MAPA : DIR_LOTE, distQ = mapa ? distPara(caixaMundo.getSize(new THREE.Vector3()).z * 0.95 + 6, (caixaMundo.max.x - caixaMundo.min.x) * 1.3 + 8) : distPara(14.5, 19);
    const k = amortecer(mapa ? 2.6 : 3.2, dt);
    camAlvo.lerp(alvo, k); camDir.lerp(dirQ, k).normalize(); camDist = lerp(camDist, distQ, k);
    camera.position.copy(camAlvo).addScaledVector(camDir, camDist); camera.lookAt(camAlvo);
    camera.updateMatrixWorld(true);
    for (const l of lotes) for (const e of l.ents) e.tickCamera?.(tempo % l.duracao);

    // --- rótulos do mapa ---
    lotes.forEach((l, i) => {
      const d = rotulos[i], p = centro(l).setY(l.grupo.position.y + 7.5).project(camera);
      d.style.left = `${(p.x * 0.5 + 0.5) * innerWidth}px`; d.style.top = `${(-p.y * 0.5 + 0.5) * innerHeight}px`;
      d.style.opacity = mapa && abertura > 1 ? 1 : 0; d.classList.toggle('aqui', l === jog.lote);
      d.innerHTML = l === jog.lote ? `${l.nome}<small>você está aqui</small>` : l.nome;
    });
    if (performance.now() > faixaAte) faixa.classList.remove('on');
    $('modo').textContent = mapa ? 'MAPA — M para voltar' : jog.dentro ? 'dentro da capela' : '';

    { const b = jog.lote.base, alvoEsc = abertura < 3.2 ? 0 : mapa ? 0.45 : 1, r = FOCO.uFocoRet.value;
      r.lerp(new THREE.Vector4(b.x - 0.3, b.z - 0.3, b.x + 10.3, b.z + 10.3), amortecer(3, dt)); FOCO.uFocoEsc.value = lerp(FOCO.uFocoEsc.value, alvoEsc, amortecer(3, dt)); }
    pos.render(scene, camera, Math.floor(tempo * 30), 40);
    requestAnimationFrame(quadro);
  }
  if (new URLSearchParams(location.search).has('dbg')) window.__jogo = { scene, camera, lotes, jog, pontes, THREE, chao, bate, loteEm, reiniciar: () => { abertura = 0; mapa = true; for (const l of lotes) l.y = 0; } };
  quadro();
}
iniciar().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre id="erro">${String(e.stack || e)}</pre>`); });
