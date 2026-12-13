// Linha do tempo de ações. Tempo = segundos ou âncora na narração ("@macaneta", "@pararam-0.2", "@porta.fim+0.1").
// Formato genérico: {"alvo": "porta_quarto", "prop": "abertura", "chaves": [["@porta", 0], ["@porta+1.5", 0.3, "saida"]]}
// "curva" opcional por ação ("linear" | "suave" | "preparacao" | "assentar") troca a interpolação das chaves de movimento
// (não mexe em "degrau"). Cena derivada por "base" usa o mapa "curvas": {"porta_lateral.abertura": "preparacao"}.
// Sem curva = comportamento antigo, chave a chave.
// Macros (atalhos que viram chaves): macaneta, pisca, sombra-passa, liga, desliga, cabeca, levantar, andar, mao.
import { aplicarCurva } from './util.js';
const k = (t, v, ease) => ({ t, v, ease });

const MACROS = {
  // maçaneta: gira, volta um pouco, insiste, trava
  macaneta: (T, a) => { const e = T(a.em), d = a.dur ?? 1.6; return [
    { prop: 'macaneta', chaves: [k(e, 0), k(e + 0.22 * d, 1, 'saida'), k(e + 0.4 * d, 0.7), k(e + 0.55 * d, 1, 'saida'), k(e + 0.8 * d, 0.85), k(e + d, 1)] },
    { prop: 'tremor', chaves: [k(e, 0), k(e + 0.1, 1), k(e + d, 0.5), k(e + d + 0.6, 0)] }]; },
  pisca: (T, a) => { const e = T(a.em), d = a.dur ?? 0.8; return [{ prop: 'pisca', chaves: [k(e, 0, 'degrau'), k(e + 0.01, 1, 'degrau'), k(e + d, 1), k(e + d + 0.01, 0, 'degrau')] }]; },
  'sombra-passa': (T, a) => [{ prop: 'caminho', chaves: [k(T(a.de), 0), k(T(a.ate), 1, a.ease ?? 'linear')] }],
  liga: (T, a) => [{ prop: a.prop ?? 'luz', chaves: [k(T(a.em), 0, 'degrau'), k(T(a.em) + (a.dur ?? 0.05), a.valor ?? 1, a.dur ? 'saida' : 'degrau')] }],
  desliga: (T, a) => [{ prop: a.prop ?? 'luz', chaves: [k(T(a.em), a.de ?? 1, 'degrau'), k(T(a.em) + (a.dur ?? 0.05), 0, a.dur ? 'entrada' : 'degrau')] }],
  cabeca: (T, a) => [{ prop: 'cabeca', chaves: [k(T(a.em), a.de ?? 0), k(T(a.em) + (a.dur ?? 0.9), a.para ?? 1, a.ease ?? 'inout')] }],
  levantar: (T, a) => [{ prop: 'levantar', chaves: [k(T(a.em), 0), k(T(a.em) + (a.dur ?? 1.6), 1, 'inout')] }],
  andar: (T, a) => [{ prop: 'caminho', chaves: [k(T(a.de), a.u0 ?? 0), k(T(a.ate), a.u1 ?? 1, a.ease ?? 'inout')] }],
  mao: (T, a) => [{ prop: 'mao', chaves: [k(T(a.em), 0), k(T(a.em) + (a.dur ?? 1.2), a.para ?? 1, 'inout')] }],
};

/** Devolve trilhas [{ent, prop, chaves:[{t,v,ease}]}] com tempos numéricos. */
export function construirAcoes(ctx, lista = [], curvas = {}) {
  const trilhas = [];
  for (const a of lista) {
    const ent = ctx.entidades[a.alvo];
    if (!ent) throw new Error(`ação para alvo inexistente: ${a.alvo}`);
    const itens = a.macro ? MACROS[a.macro]?.(ctx.T, a) : [{ prop: a.prop, chaves: a.chaves.map((c) => (Array.isArray(c) ? k(ctx.T(c[0]), c[1], c[2]) : { ...c, t: ctx.T(c.t) })) }];
    if (!itens) throw new Error(`macro desconhecida: ${a.macro}`);
    for (const it of itens) {
      it.chaves = aplicarCurva(it.chaves, a.curva ?? curvas[`${a.alvo}.${it.prop}`]);
      if (!ent.props?.[it.prop]) throw new Error(`"${a.alvo}" não tem a propriedade "${it.prop}"`);
      // mesma propriedade em mais de uma ação (ex.: duas tentativas na maçaneta) → UMA trilha só, em ordem de tempo.
      // (Duas trilhas separadas brigavam: a segunda devolvia o próprio valor inicial e apagava a primeira.)
      const ja = trilhas.find((x) => x.ent === ent && x.prop === it.prop);
      if (ja) ja.chaves.push(...it.chaves); else trilhas.push({ ent, prop: it.prop, chaves: [...it.chaves], alvo: a.alvo });
    }
  }
  for (const tr of trilhas) tr.chaves.sort((x, y) => x.t - y.t);
  return trilhas;
}
export { MACROS };
