// Núcleo do Studio 3D Environment Engine: lê a cena (JSON) + estilo do canal, monta o mundo e expõe
// window.renderFrame(quadro) determinístico para o render.mjs. Abra index.html?cena=/cenas/x.json para ver ao vivo.
import { aplicarNeblinaVolume } from './neblina-volume.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { configurarMateriais } from './materiais.js';
import { OBJETOS } from './objetos.js';
import { AMBIENTES } from './ambientes.js';
import { criarLuz } from './luz.js';
import { CLIMA, aplicarNeblinaEmAltura } from './clima.js';
import { ATORES } from './atores.js';
import { criarCamera } from './camera.js';
import { criarParallax } from './parallax.js';
import { construirAcoes } from './acoes.js';
import { Pos } from './pos.js';
import { coletar, precarregar } from './recursos.js';
import { trilha, mesclar, norm, ruidoF, rad } from './util.js';

const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 960), H = +(q.get('h') || 540);

async function json(url) { const r = await fetch(url); if (!r.ok) throw new Error(`não achei ${url} (${r.status})`); return r.json(); }
async function carregarCena(url) {
  let c = await json(url);
  if (c.base) { const b = await carregarCena(new URL(c.base, location.origin + url).pathname); delete c.base; c = mesclar(b, c); }
  return c;
}

async function iniciar() {
  const cena = await carregarCena(q.get('cena') || '../cenas/teste-A.json');
  const estilo = await carregarCena(`../estilos/${cena.estilo}.json`);
  const fps = cena.fps ?? 24, durCena = Number(cena.duracao), duracao = +q.get('dur') || (Number.isFinite(durCena) && durCena > 0 ? durCena : 10); // "audio" sem ?dur → 10 s
  configurarMateriais({ ...estilo.materiais, ...(cena.materiais ?? {}) }); // a cena pode ajustar (ex.: "materiais": {"relevo": 2})

  // ---- âncoras na narração ----
  const ancoras = { ...(cena.ancoras_padrao ?? {}) }, fins = {};
  if (cena.palavras) {
    try {
      const pal = (await json(cena.palavras)).palavras;
      for (const w of pal) { const n = norm(w.palavra); if (!(n in fins)) { ancoras[n] = w.inicio; fins[n] = w.fim; } } // 1ª ocorrência
    } catch (e) { console.warn('sem palavras.json, usando âncoras padrão:', e.message); }
  }
  for (const [nome, a] of Object.entries(cena.ancoras ?? {})) ancoras[norm(nome)] = typeof a === 'number' ? a : ancoras[norm(a.palavra)] + (a.desloc ?? 0);
  const T = (x) => {
    if (typeof x === 'number') return x;
    const m = /^@([^.+\-]+)(\.fim)?([+-][\d.]+)?$/.exec(String(x).trim());
    if (!m) throw new Error(`tempo inválido: ${x}`);
    const n = norm(m[1]), base = m[2] ? fins[n] : ancoras[n];
    if (base === undefined) throw new Error(`âncora não encontrada: ${m[1]}`);
    return base + (m[3] ? parseFloat(m[3]) : 0);
  };

  // ---- renderer / cena / câmera ----
  const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.NoToneMapping;
  const R = estilo.render ?? {};
  renderer.shadowMap.enabled = R.sombras !== false; renderer.shadowMap.type = R.sombra_tipo === 'basica' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const nb = { ...(estilo.neblina ?? {}), ...(cena.neblina ?? {}) };
  scene.background = new THREE.Color(nb.cor ?? '#06080b');
  if (nb.densidade) scene.fog = new THREE.FogExp2(nb.cor ?? '#06080b', nb.densidade);
  const camera = new THREE.PerspectiveCamera(40, W / H, cena.camera?.near ?? 0.05, cena.camera?.far ?? 60); scene.add(camera); // near/far configuráveis (padrão 0,05/60). Vista aérea com far grande: subir o near (ex.: 2) senão camadas rentes ao mar (rastro, raso) piscam por falta de precisão de profundidade
  // ambiente refletido fraco (metais e vernizes não ficam pretos); intensidade pelo estilo
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = R.ambiente_refletido ?? 0.06;
  if (q.has('claro')) { scene.add(new THREE.AmbientLight('#ffffff', 2.5)); scene.fog = null; } // depuração: ver a geometria

  const entidades = {}, lista = [];
  const ctx = {
    scene, camera, fps, W, H, estilo, T, entidades, luzes: {}, debug: q.has('claro'),
    multLuz: (estilo.luz?.mult ?? 1) * (cena.mult_luz ?? 1), sombraRes: R.sombra_res ?? 1024,
    vento: (t) => (cena.vento ?? 0.4) * (0.55 + 0.45 * ruidoF(t * 0.25, 77)),
    registrar(id, ent) { if (id) entidades[id] = ent; lista.push(ent); if (ent.luz && id) ctx.luzes[id] = ent.luz; return ent; },
    posicionar(obj, s) { if (s.pos) obj.position.set(...s.pos); if (s.rotY) obj.rotation.y = rad(s.rotY); if (s.rotX) obj.rotation.x = rad(s.rotX); if (s.rotZ) obj.rotation.z = rad(s.rotZ); if (s.escala) obj.scale.setScalar(s.escala); },
    criarObjeto(s, pai = scene) {
      const f = OBJETOS[s.tipo]; if (!f) throw new Error(`objeto desconhecido: ${s.tipo}`);
      const ent = f(ctx, s); ctx.posicionar(ent.obj, s);
      if (s.camera) { camera.add(ent.obj); ent.obj.position.set(...(s.offset ?? [0.16, -0.14, 0.05])); } else pai.add(ent.obj);
      return ctx.registrar(s.id, ent);
    },
    alvoMundo(ref) { // "obj:id" ou "obj:id.alvo"
      const [id, a] = ref.replace(/^obj:/, '').split('.'); const e = entidades[id]; if (!e) throw new Error(`alvo inexistente: ${ref}`);
      const o = a ? e.alvos?.[a] : e.obj; if (!o) throw new Error(`alvo inexistente: ${ref}`);
      o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    },
  };
  ctx.clima = Object.fromEntries(Object.entries(CLIMA).map(([k, f]) => [k, (s) => f(ctx, s)]));

  // névoa animável (alvo "neblina"): densidade e mistura 0..1 entre a cor da cena e "cor2" (ex.: sala amarela → vazio cinza).
  if (scene.fog) {
    const c1 = new THREE.Color(nb.cor ?? '#06080b'), c2 = new THREE.Color(nb.cor2 ?? nb.cor ?? '#06080b');
    ctx.registrar('neblina', { obj: new THREE.Object3D(), props: {
      densidade: (v) => { scene.fog.density = v; },
      mistura: (v) => { scene.fog.color.copy(c1).lerp(c2, v); scene.background.copy(scene.fog.color); } } });
  }
  await precarregar(coletar(cena), renderer);              // biblioteca baixada: antes de montar a cena
  for (const s of cena.ambiente ?? []) { const ent = AMBIENTES[s.tipo](ctx, s); scene.add(ent.obj); ctx.registrar(s.id, ent); }
  for (const s of cena.objetos ?? []) ctx.criarObjeto(mesclar(s, cena.ajustes_objetos?.[s.id]));
  for (const [indice, spec] of (cena.luzes ?? []).entries()) {
    const s = mesclar(spec, cena.ajustes_luzes?.[indice]);
    const ent = criarLuz(ctx, s);
    scene.add(ent.obj);
    ctx.registrar(s.id, ent);
  }
  for (const s of cena.atores ?? []) { const ent = ATORES[s.tipo](ctx, s); ctx.posicionar(ent.obj, s); scene.add(ent.obj); ctx.registrar(s.id, ent); }
  for (const s of cena.clima ?? []) { const ent = CLIMA[s.tipo](ctx, s); if (!ent.obj.parent) scene.add(ent.obj); ctx.registrar(s.id, ent); }
  if (scene.fog && nb.altura) aplicarNeblinaEmAltura(scene, nb.altura);
  if (scene.fog && nb.volume) ctx.registrar('neblina_volume', aplicarNeblinaVolume(ctx, nb.volume)); // feixe de luz na névoa (03/12)
  // lanterna presa à câmera aponta para a frente da câmera
  for (const e of lista) if (e.luz?.isSpotLight && e.obj.parent === camera) { e.luz.target.position.set(-0.16, 0.12, -4); }

  const atrasados = (cena.objetos ?? []).filter((s) => s.camera && s.atraso > 0 && entidades[s.id])
    .map((s) => ({ ent: entidades[s.id], atraso: s.atraso, q: new THREE.Quaternion() }));
  const acoes = construirAcoes(ctx, cena.acoes, cena.curvas);
  const cam = criarCamera(ctx, cena.camera ?? {});
  const parallax = cena.camera?.parallax_infinito ? criarParallax(ctx, cena.camera.parallax_infinito) : null;
  const pos = new Pos(renderer, W, H, { ...(estilo.pos ?? {}), ...(cena.pos ?? {}) });
  await pos.ready; // codex-39: LUT pronta antes do aquecimento/captura.
  const dt = 1 / fps;
  // sombras_max (cena ou estilo.render): só as N luzes com sombra mais perto da câmera projetam sombra no quadro;
  // a presa à câmera (lanterna) vem primeiro. Função de t (determinística). Sem o campo, nada muda.
  // Motivo: o hall tem 14 luzes com sombra e estoura 16 unidades de textura (chão molhado não cabe).
  const sombrasMax = cena.sombras_max ?? R.sombras_max;
  const fontesSombra = [];
  if (sombrasMax != null) scene.traverse((o) => { if (o.isLight && o.castShadow) fontesSombra.push(o); });
  const naCamera = (o) => { for (let p = o.parent; p; p = p.parent) if (p === camera) return true; return false; };
  const pCam = new THREE.Vector3(), pLuz = new THREE.Vector3();
  function limitarSombras() {
    if (!fontesSombra.length) return;
    scene.updateMatrixWorld(); camera.getWorldPosition(pCam);
    fontesSombra.map((L) => ({ L, d: naCamera(L) ? -1 : L.getWorldPosition(pLuz).distanceTo(pCam) }))
      .sort((a, b) => a.d - b.d).forEach((x, i) => { x.L.castShadow = i < sombrasMax; });
  }

  function atualizar(t) {
    parallax?.(t);
    for (const tr of acoes) tr.ent.props[tr.prop](trilha(tr.chaves, t), trilha(tr.chaves, t - dt));
    for (const e of lista) e.tick?.(t);            // fase 1: mundo (objetos, luzes, atores) no instante t
    // item 6 dos princípios: objeto preso à câmera com "atraso" (s) aponta para onde a câmera olhava em t - atraso.
    // Função pura de t (determinística): calcula a câmera no instante atrasado, guarda a orientação e refaz em t.
    for (const e of atrasados) { cam.aplicar(Math.max(0, t - e.atraso)); camera.updateMatrixWorld(true); e.q.copy(camera.quaternion); }
    const r = cam.aplicar(t);                       // fase 2: câmera (pode seguir ator já atualizado)
    camera.updateMatrixWorld(true);
    limitarSombras();
    for (const e of atrasados) e.ent.obj.quaternion.copy(camera.quaternion).invert().multiply(e.q);
    for (const e of lista) e.tickCamera?.(t);      // fase 3: o que depende da câmera (billboard, poeira, feixe)
    return r;                                       // → renderFrame(f) não depende de quadros anteriores (revisão N4)
  }
  if (q.has('dbg')) window.__dbg = { scene, camera, ctx, THREE };
  // desloc_t: cena derivada que começa no meio da base (plano contínuo que cobre 2 blocos de voz)
  // borrao_movimento (06/12, BREU-034 T2): N subquadros dentro do obturador (fração do quadro, 0,5 = 180°) e média, como
  // câmera de cinema; tira o "tremido" estroboscópico de pan/tele em 24 fps. O grão usa o quadro inteiro (não some na média).
  // A média vai para um canvas 2D (window.saidaCanvas), que o render.mjs captura no lugar do WebGL.
  const nBorrao = Math.max(1, Math.round(cena.pos?.borrao_movimento ?? 0)), obt = cena.pos?.obturador ?? 0.5;
  const acc = nBorrao > 1 ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : null, acc2 = acc?.getContext('2d');
  window.renderFrame = (f) => {
    if (!acc) { const t = f / fps + (cena.desloc_t ?? 0); const { foco } = atualizar(t); pos.render(scene, camera, f, foco); window.saidaCanvas = null; return true; }
    for (let i = 0; i < nBorrao; i++) {
      const fs = f + ((i + 0.5) / nBorrao - 0.5) * obt, { foco } = atualizar(fs / fps + (cena.desloc_t ?? 0));
      pos.render(scene, camera, f, foco); acc2.globalAlpha = 1 / (i + 1); acc2.drawImage(canvas, 0, 0);
    }
    window.saidaCanvas = acc; return true;
  };
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  window.info = { id: cena.id, fps, duracao, quadros: Math.round(duracao * fps), W, H, ancoras, fins, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), audio: cena.audio ?? null, pausas: cena.pausas ?? [] };
  // aquecimento: o 1º render de uma página compila shaders e envia texturas/sombras; sem ele o 1º quadro capturado
  // podia diferir do mesmo quadro renderizado depois (achado no teste de determinismo). Só então a cena fica "pronta".
  window.renderFrame(0); window.renderFrame(Math.round(duracao * fps / 2)); window.renderFrame(0);
  window.ready = true;

  if (!q.has('render')) { // prévia ao vivo no navegador
    const t0 = performance.now(), hud = document.getElementById('hud');
    const loop = () => { const t = ((performance.now() - t0) / 1000) % duracao; const f = Math.floor(t * fps); window.renderFrame(f); if (hud) hud.textContent = `${cena.id} · ${t.toFixed(2)} s · quadro ${f}`; requestAnimationFrame(loop); };
    loop();
  }
}
iniciar().catch((e) => { window.err = String(e.stack || e); console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88">${window.err}</pre>`); });
