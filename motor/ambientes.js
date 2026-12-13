// Ambientes paramétricos. "sala" é o gerador base (quarto, corredor, banheiro, porão… mudam só parâmetros e materiais).
// Paredes têm vãos; um vão pode receber porta ou janela da biblioteca de objetos automaticamente.
import * as THREE from 'three';
import { material } from './materiais.js';
import { malha } from './objetos.js';

// orientação de cada parede: posição do plano interno, rotação Y e como o "centro" do vão (em coordenada do mundo) vira eixo local
const PAREDES = {
  fundo: (L, P) => ({ pos: [0, 0, -P / 2], rot: 0, local: (c) => c, comp: L }),
  frente: (L, P) => ({ pos: [0, 0, P / 2], rot: Math.PI, local: (c) => -c, comp: L }),
  esq: (L, P) => ({ pos: [-L / 2, 0, 0], rot: Math.PI / 2, local: (c) => -c, comp: P }),
  dir: (L, P) => ({ pos: [L / 2, 0, 0], rot: -Math.PI / 2, local: (c) => c, comp: P }),
};

/** Parede ao longo do eixo X local, face interna voltada para +Z local, com vãos [{c, w, y0, y1}]. */
function paredeComVaos(comp, alt, vaos, esp, mat, pai, rodape) {
  const cortes = [...vaos].sort((a, b) => a.c - b.c);
  let x = -comp / 2;
  const seg = (x0, x1, y0, y1) => {
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return;
    const m = mat(x1 - x0, y1 - y0);
    malha(new THREE.BoxGeometry(x1 - x0, y1 - y0, esp), m, (x0 + x1) / 2, (y0 + y1) / 2, -esp / 2, pai);
    if (rodape && y0 === 0) malha(new THREE.BoxGeometry(x1 - x0, 0.09, 0.015), rodape, (x0 + x1) / 2, 0.045, 0.007, pai, false);
  };
  for (const v of cortes) {
    const a = v.c - v.w / 2, b = v.c + v.w / 2;
    seg(x, a, 0, alt); seg(a, b, v.y1, alt); seg(a, b, 0, v.y0); x = b;
  }
  seg(x, comp / 2, 0, alt);
}

export function sala(ctx, s) {
  const L = s.largura ?? 3.6, P = s.profundidade ?? 3.4, A = s.altura ?? 2.6, e = s.esp_parede ?? 0.14;
  const g = new THREE.Group(); g.position.set(...(s.pos ?? [0, 0, 0])); g.rotation.y = (s.rotY ?? 0) * Math.PI / 180;
  const espPar = s.parede ?? { tex: 'papel', cor: '#4d5a52' };
  const matParede = (w, h) => material({ ...espPar, rep: [w / 1.4, h / 1.4] });
  const rod = s.rodape === false ? null : material({ cor: '#2a241e', rough: 0.6 });
  const piso = malha(new THREE.BoxGeometry(L + 2 * e, 0.1, P + 2 * e), material({ ...(s.piso ?? { tex: 'madeira', cor: '#4a3626' }), rep: [L / 1.6, P / 1.6] }), 0, -0.05, 0, g);
  piso.castShadow = false;
  if (s.teto !== false) malha(new THREE.BoxGeometry(L + 2 * e, 0.1, P + 2 * e), material({ ...(s.teto ?? { tex: 'reboco', cor: '#5f625e' }), rep: [L / 2, P / 2] }), 0, A + 0.05, 0, g);
  const sem = new Set(s.sem ?? []);
  const vaosPor = {};
  for (const v of s.vaos ?? []) (vaosPor[v.parede] ??= []).push(v);
  const filhos = [];
  for (const nome of Object.keys(PAREDES)) {
    if (sem.has(nome)) continue;
    const cfg = PAREDES[nome](L, P), pg = new THREE.Group();
    pg.position.set(...cfg.pos); pg.rotation.y = cfg.rot; g.add(pg);
    const lista = (vaosPor[nome] ?? []).map((v) => {
      const porta = !!v.porta, w = v.largura ?? (porta ? 0.86 : 1.0);
      const y0 = v.peitoril ?? (porta ? 0 : 0.9), y1 = y0 + (v.altura ?? (porta ? 2.05 : 1.2));
      return { ...v, c: cfg.local(v.centro ?? 0), w: porta ? w + 0.14 : w, y0, y1, wObj: w };
    });
    paredeComVaos(cfg.comp, A, lista, e, matParede, pg, rod);
    for (const v of lista) {
      const tipo = v.porta ? 'porta' : v.janela ? 'janela' : null;
      if (!tipo) continue;
      const spec = { ...(v[tipo] === true ? {} : v[tipo]), tipo, largura: v.wObj, altura: v.y1 - v.y0, esp_parede: e };
      const ent = ctx.criarObjeto(spec, pg);
      ent.obj.position.set(v.c, v.y0, -e / 2);
      filhos.push(ent);
    }
  }
  return { obj: g, props: {}, filhos };
}

export const AMBIENTES = { sala, quarto: sala, corredor: (ctx, s) => sala(ctx, { largura: 1.3, profundidade: 6, altura: 2.5, ...s }) };
