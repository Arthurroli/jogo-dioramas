// Peças low-poly. Origem no piso, exceto luminária de teto (ponto de fixação).
// Comuns: material {tex,cor,rough,metal}, pos, rotY, escala.
// coluna: altura, largura, forma ('redonda'/'quadrada'), capitel.
// arco: largura e altura livres, espessura, profundidade, forma ('pleno'/'ogival').
// escada: largura, degraus, piso, espelho, corrimao (lado direito).
// prateleira: largura, altura, profundidade, niveis.
// caixa_detalhe: tamanho [L,A,P], chanfro.
// luminaria: montagem ('teto'/'parede'/'poste'), altura, cor, intensidade, distancia, sombra.
// cerca: largura, altura, modulos. poste: altura, largura. Dimensões em metros.
import * as THREE from 'three';
import { material } from './materiais.js';
import { criarLuz } from './luz.js';

function peca(s) {
  const obj = new THREE.Group();
  const mat = material(s.material ?? { cor: '#777777' });
  const mesh = (geo, x, y, z, acabamento = mat) => {
    const m = new THREE.Mesh(geo, acabamento);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    obj.add(m);
    return m;
  };
  const box = (w, h, d, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), x, y, z);
  return { obj, mesh, box, props: {} };
}

export const PECAS_GENERICAS = {
  coluna(ctx, s) {
    const p = peca(s), h = s.altura ?? 3, w = s.largura ?? .36;
    const geo = s.forma === 'redonda'
      ? new THREE.CylinderGeometry(w/2, w/2, h, 12)
      : new THREE.BoxGeometry(w, h, w);
    p.mesh(geo, 0, h/2, 0);
    if (s.capitel) p.box(w*1.35, .12, w*1.35, 0, h-.06, 0);
    return p;
  },
  arco(ctx, s) {
    const p = peca(s), r = (s.largura ?? 1.4)/2, e = s.espessura ?? .16;
    const ogival = s.forma === 'ogival';
    const vertical = Math.max(0, (s.altura ?? 2.5) - r*(ogival ? Math.sqrt(3) : 1));
    const perfil = (raio) => {
      const pontos = [[raio, 0]];
      for (let i = 0; i <= 12; i++) {
        const t = Math.PI*i/12;
        const lado = Math.cos(t) >= 0 ? 1 : -1;
        const ang = ogival ? Math.PI*Math.min(i, 12-i)/18 : t;
        pontos.push([ogival ? lado*raio*(2*Math.cos(ang)-1) : raio*Math.cos(t),
                     vertical + raio*Math.sin(ang)*(ogival ? 2 : 1)]);
      }
      pontos.push([-raio, 0]);
      return pontos;
    };
    const pontos = [...perfil(r+e), ...perfil(r).reverse()].map(([x,y]) => new THREE.Vector2(x,y));
    const d = s.profundidade ?? .25;
    p.mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pontos), { depth: d, bevelEnabled: false }), 0, 0, -d/2);
    return p;
  },
  escada(ctx, s) {
    const p = peca(s), w = s.largura ?? 1.1, n = s.degraus ?? 6;
    const d = s.piso ?? .28, h = s.espelho ?? .18;
    for (let i = 0; i < n; i++) {
      p.box(w, h*(i+1), d, 0, h*(i+1)/2, -i*d);
      if (s.corrimao) p.box(.045, .9, .045, w/2-.035, h*(i+1)+.45, -i*d);
    }
    if (s.corrimao) {
      const barra = p.box(.055, .055, (n-1)*Math.hypot(d,h)+.08, w/2-.035, .9+h*(n+1)/2, -(n-1)*d/2);
      barra.rotation.x = Math.atan2(h,d);
    }
    return p;
  },
  prateleira(ctx, s) {
    const p = peca(s), w = s.largura ?? 1, h = s.altura ?? 1.8, d = s.profundidade ?? .35;
    const n = Math.max(2, s.niveis ?? 4);
    for (const x of [-w/2+.025, w/2-.025]) p.box(.05,h,d,x,h/2,0);
    for (let i = 0; i < n; i++) p.box(w,.045,d,0,.023+i*(h-.046)/(n-1),0);
    return p;
  },
  caixa_detalhe(ctx, s) {
    const p = peca(s), [w,h,d] = s.tamanho ?? [.5,.5,.5];
    const e = Math.min(s.chanfro ?? .025, Math.min(w,h,d)/4);
    const shape = new THREE.Shape().moveTo(-w/2+e, e).lineTo(w/2-e,e)
      .lineTo(w/2-e,h-e).lineTo(-w/2+e,h-e).closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: d-2*e, bevelEnabled: e > 0, bevelSize: e, bevelThickness: e, bevelSegments: 1,
    });
    p.mesh(geo,0,0,-d/2+e);
    return p;
  },
  luminaria(ctx, s) {
    const p = peca(s), montagem = s.montagem ?? 'teto';
    const y = montagem === 'poste' ? (s.altura ?? 3) : -.13;
    const z = montagem === 'parede' ? .17 : 0;
    if (montagem === 'poste') p.box(.085,y,.085,0,y/2,0);
    else p.box(.045,.16,.045,0,-.06,z);
    p.box(.31,.10,.26,0,y,z);
    const cor = s.cor ?? '#ffdfb4';
    const emissor = p.mesh(new THREE.BoxGeometry(.24,.018,.20), 0,y-.056,z,
      new THREE.MeshBasicMaterial({ color: cor }));
    emissor.castShadow = false;
    const luz = criarLuz(ctx, { ...s, tipo: 'ponto', cor, pos: [0,y-.085,z],
      intensidade: s.intensidade ?? 4 });
    p.obj.add(luz.obj);
    return { ...p, luz: luz.luz, props: luz.props, tick: luz.tick };
  },
  cerca(ctx, s) {
    const p = peca(s), w = s.largura ?? 3, h = s.altura ?? 1, n = Math.max(1, s.modulos ?? 3);
    for (let i = 0; i <= n; i++) p.box(.09,h,.09,-w/2+i*w/n,h/2,0);
    for (const y of [h*.32,h*.76]) p.box(w,.08,.055,0,y,0);
    return p;
  },
  poste(ctx, s) {
    const p = peca(s), h = s.altura ?? 3, w = s.largura ?? .12;
    p.mesh(new THREE.CylinderGeometry(w*.36,w/2,h,8),0,h/2,0);
    return p;
  },
};
