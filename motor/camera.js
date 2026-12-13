// Câmera: cada campo (pos, olhar, fov, foco, roll, mao, passo) tem a sua própria trilha de chaves,
// então dá para mudar só o foco ou só o tremor sem travar o movimento. Chaves aceitam referências:
//   "obj:porta_quarto.macaneta"  → posição no mundo de um alvo nomeado
//   {"seguir": "pessoa", "offset": [x,y,z]} → ponto preso ao ator (no referencial dele; com "mundo": true, offset em eixos do mundo)
// e atalhos de movimento ("mov") expandidos por MOVIMENTOS abaixo. "curva" opcional na chave, no "mov" ou na câmera inteira.
// Semântica (revisão N7): entre duas chaves o campo SEMPRE interpola durante todo o intervalo. Para a câmera ficar parada
// e só depois começar a seguir/mover, ponha uma chave repetindo a posição no instante em que o movimento deve começar.
import * as THREE from 'three';
import { EASE, spline, ruidoF, rad, lerp, aplicarCurva } from './util.js';

const CAMPOS = ['pos', 'olhar', 'fov', 'foco', 'roll', 'mao', 'passo', 'dz'];

/** Biblioteca de movimentos reutilizáveis → chaves. Tempos já numéricos. */
export const MOVIMENTOS = {
  aproximacao: (m) => [{ t: m.de, pos: m.pos_ini, olhar: m.olhar, fov: m.fov }, { t: m.ate, pos: m.pos_fim, olhar: m.olhar_fim ?? m.olhar, ease: m.ease ?? 'inout' }],
  afastamento: (m) => MOVIMENTOS.aproximacao(m),
  travelling: (m) => [{ t: m.de, pos: m.pos_ini, olhar: m.olhar_ini, fov: m.fov }, { t: m.ate, pos: m.pos_fim, olhar: m.olhar_fim, ease: m.ease ?? 'inout' }],
  dolly: (m) => MOVIMENTOS.aproximacao(m),
  dolly_zoom: (m) => MOVIMENTOS['dolly-zoom'](m),
  // "dolly zoom": a câmera anda e o fov compensa A CADA QUADRO pela distância real (revisão N7), o alvo fica do mesmo
  // tamanho o tempo todo e o fundo "respira". dz = meia-largura do enquadramento no plano do alvo (constante).
  'dolly-zoom': (m) => {
    const d = (p) => Math.hypot(p[0] - m.olhar[0], p[1] - m.olhar[1], p[2] - m.olhar[2]);
    const dz = d(m.pos_ini) * Math.tan(rad(m.fov ?? 40) / 2);
    const f2 = 2 * Math.atan(dz / d(m.pos_fim)) * 180 / Math.PI;
    return [{ t: m.de, pos: m.pos_ini, olhar: m.olhar, fov: m.fov ?? 40, dz }, { t: m.ate, pos: m.pos_fim, olhar: m.olhar, fov: f2, dz, ease: m.ease ?? 'inout' },
      { t: m.ate + 1e-3, dz: 0, corte: true }];
  },
  panoramica: (m) => [{ t: m.de, pos: m.pos, olhar: m.olhar_ini, fov: m.fov }, { t: m.ate, pos: m.pos, olhar: m.olhar_fim, ease: m.ease ?? 'inout' }],
  revelacao: (m) => [{ t: m.de, pos: m.pos_ini, olhar: m.olhar_ini, fov: m.fov }, { t: m.ate, pos: m.pos_fim, olhar: m.olhar_fim, ease: m.ease ?? 'suave', via: m.via }],
  // corte seco para um plano novo que avança devagar (close em detalhe)
  close: (m) => {
    const p = m.pos, o = m.olhar; const a = m.aproxima ?? 0.12;
    const dir = Array.isArray(o) ? [o[0] - p[0], o[1] - p[1], o[2] - p[2]] : [0, 0, 0], n = Math.hypot(...dir) || 1;
    return [{ t: m.em, pos: p, olhar: o, fov: m.fov ?? 35, foco: m.foco, corte: true }, { t: m.ate, pos: p.map((v, i) => v + dir[i] / n * a), ease: 'linear' }];
  },
  // câmera de segurança: fixa, alta, grande-angular (combine com o estilo "cctv" no pós)
  seguranca: (m) => [{ t: m.em ?? m.de, pos: m.pos, olhar: m.olhar, fov: m.fov ?? 80, mao: 0, passo: 0, corte: true }],
  // primeira pessoa: caminho de olhos com balanço de passos
  'primeira-pessoa': (m) => {
    const ks = [{ t: m.de, pos: m.caminho[0], olhar: m.olhares?.[0] ?? m.olhar, fov: m.fov ?? 62, passo: m.passo ?? 1, mao: m.mao ?? 0.6 }];
    const n = m.caminho.length - 1;
    for (let i = 1; i <= n; i++) ks.push({ t: lerp(m.de, m.ate, i / n), pos: m.caminho[i], olhar: m.olhares?.[i] ?? m.olhar, ease: i === n ? 'saida' : 'linear' });
    return ks;
  },
  seguir: (m) => [{ t: m.de, pos: { seguir: m.ator, offset: m.offset ?? [0.35, 1.65, -1.1] }, olhar: { seguir: m.ator, offset: m.olhar_offset ?? [0, 1.3, 1.5] }, fov: m.fov ?? 45 }],
  'mudanca-foco': (m) => [{ t: m.de, foco: m.foco_ini }, { t: m.ate, foco: m.foco_fim, ease: m.ease ?? 'inout' }],
  parada: (m) => [{ t: m.em, mao: m.mao ?? 0, passo: 0 }],
};

export function criarCamera(ctx, spec) {
  const cam = ctx.camera;
  const trilhas = Object.fromEntries(CAMPOS.map((c) => [c, []]));
  const brutas = [];
  for (const k of spec.chaves ?? []) {
    if (k.mov) {
      const m = { ...k }; for (const c of ['de', 'ate', 'em']) if (c in m) m[c] = ctx.T(m[c]);
      if (!MOVIMENTOS[k.mov]) throw new Error(`movimento desconhecido: ${k.mov}`);
      brutas.push(...aplicarCurva(MOVIMENTOS[k.mov](m), k.curva));
    } else brutas.push({ ...k, t: ctx.T(k.t), ease: k.curva ?? k.ease });
  }
  brutas.sort((a, b) => a.t - b.t);
  if (spec.curva) brutas.splice(0, brutas.length, ...aplicarCurva(brutas, spec.curva)); // "curva" da câmera inteira
  for (const k of brutas) for (const c of CAMPOS) if (k[c] !== undefined) trilhas[c].push({ t: k.t, v: k[c], ease: k.ease, corte: k.corte, via: c === 'pos' ? k.via : undefined });
  const padrao = { fov: spec.fov ?? 40, roll: 0, mao: spec.mao ?? 0, passo: 0, dz: 0 };

  const resolver = (v) => {
    if (Array.isArray(v) || typeof v === 'number') return v;
    if (typeof v === 'string') return ctx.alvoMundo(v).toArray();
    if (v && v.seguir) { const e = ctx.entidades[v.seguir]; const o = e.ancora ?? e.obj; const p = new THREE.Vector3(...(v.offset ?? [0, 0, 0])); o.updateWorldMatrix(true, false);
      if (v.mundo) return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).add(p).toArray(); // offset no mundo (câmera de maquete que acompanha sem girar)
      return p.applyMatrix4(o.matrixWorld).toArray(); }
    return v;
  };
  const mixV = (a, b, e) => (Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], e)) : lerp(a, b, e));
  function valor(campo, t) {
    const tr = trilhas[campo];
    if (!tr.length) return padrao[campo];
    if (t <= tr[0].t) return resolver(tr[0].v);
    let i = 0; while (i < tr.length - 1 && t >= tr[i + 1].t) i++;
    if (i === tr.length - 1) return resolver(tr[i].v);
    const a = tr[i], b = tr[i + 1];
    if (b.corte) return resolver(a.v);
    const e = (EASE[b.ease ?? 'suave'] ?? EASE.suave)((t - a.t) / Math.max(1e-6, b.t - a.t));
    if (campo === 'pos' && b.via) return spline([resolver(a.v), ...b.via, resolver(b.v)], e);
    return mixV(resolver(a.v), resolver(b.v), e);
  }
  const freq = spec.passo_freq ?? 1.7, alvo = new THREE.Vector3();
  return {
    aplicar(t) {
      const pos = valor('pos', t), olhar = valor('olhar', t), passo = valor('passo', t), mao = valor('mao', t);
      const bob = passo * Math.abs(Math.sin(Math.PI * freq * t));
      cam.position.set(pos[0], pos[1] + bob * 0.035, pos[2]);
      alvo.set(...olhar); cam.lookAt(alvo);
      cam.translateX(passo * 0.018 * Math.sin(Math.PI * freq * t));
      cam.rotateZ(rad(valor('roll', t) + passo * 0.6 * Math.sin(Math.PI * freq * t)));
      if (mao) { cam.rotateX(rad(mao * 0.55) * ruidoF(t * 0.9, 1)); cam.rotateY(rad(mao * 0.75) * ruidoF(t * 0.7, 2)); }
      const dz = valor('dz', t);
      cam.fov = dz > 0 ? 2 * Math.atan(dz / Math.max(0.05, cam.position.distanceTo(alvo))) * 180 / Math.PI : valor('fov', t);
      cam.updateProjectionMatrix();
      const f = valor('foco', t);
      return { foco: f === undefined ? cam.position.distanceTo(alvo) : (typeof f === 'number' ? f : cam.position.distanceTo(new THREE.Vector3(...resolver(f)))) };
    },
  };
}
