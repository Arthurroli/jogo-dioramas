// Mercadinho escuro (Claude, 29/11/2026): loja de conveniência abandonada à noite, a partir de referência.
// Peças merc_*: sala, gôndola com produtos, balcão do caixa, geladeiras, luminária, fio, entulho.
import * as THREE from 'three';
import { rng } from './util.js';

const sombra = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
function tex(w, h, pintar, rep = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
const caixa = (g, mat, x, y, z, w, h, d) => { const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); g.add(m); return m; };

// ---------- texturas ----------
function texLadrilho(seed, tam) {
  // um ladrilho grande por quadrado da textura; 4×4 ladrilhos com variação de tom, sujeira e rejunte escuro
  return tex(512, 512, (c, w, h) => {
    const r = rng(seed), n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 0.85 + r() * 0.25;
      c.fillStyle = `rgb(${Math.round(158 * v)},${Math.round(162 * v)},${Math.round(136 * v)})`;
      c.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 90; k++) {
        c.globalAlpha = 0.04 + r() * 0.08; c.fillStyle = r() > 0.5 ? '#2a3328' : '#d0d6c0';
        const q = 2 + r() * 18; c.fillRect(i * s + r() * s, j * s + r() * s, q, q);
      }
      c.globalAlpha = 0.18; c.fillStyle = '#ffffff'; c.fillRect(i * s + 6, j * s + 6, s - 12, 3);
      c.globalAlpha = 1;
    }
    // rejunte fino e um pouco torto (ladrilho assentado à mão)
    c.strokeStyle = '#2a3026'; c.lineWidth = 3.5;
    const torto = (a, b, vertical) => { c.beginPath(); for (let t = 0; t <= 8; t++) { const u = t / 8 * w, d = (r() - 0.5) * 4; vertical ? (t ? c.lineTo(a + d, u) : c.moveTo(a + d, u)) : (t ? c.lineTo(u, a + d) : c.moveTo(u, a + d)); } c.stroke(); };
    for (let i = 0; i <= n; i++) { torto(i * s, 0, true); torto(i * s, 0, false); }
  }, [1, 1]);
}
function texSujo(seed, base, manchas = 400) {
  return tex(256, 256, (c, w, h) => {
    const r = rng(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let k = 0; k < manchas; k++) { c.globalAlpha = 0.03 + r() * 0.1; c.fillStyle = r() > 0.5 ? '#000000' : '#ffffff'; const q = 2 + r() * 30; c.fillRect(r() * w, r() * h, q, q * (0.3 + r())); }
    c.globalAlpha = 1;
  }, [1, 1]);
}
// rótulo de embalagem: listras, faixa de marca e "logo"; cada cor de produto ganha a sua
function texRotulo(seed, cor) {
  return tex(64, 96, (c, w, h) => {
    const r = rng(seed); c.fillStyle = cor; c.fillRect(0, 0, w, h);
    const tipo = Math.floor(r() * 4);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    if (tipo === 0) for (let x = 4; x < w; x += 10) c.fillRect(x, 0, 3, h);
    if (tipo === 1) { c.fillRect(0, h * 0.35, w, h * 0.3); }
    if (tipo === 2) { c.beginPath(); c.arc(w / 2, h * 0.45, w * 0.3, 0, 7); c.fill(); }
    if (tipo === 3) { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, h * 0.6, w, h * 0.25); }
    c.fillStyle = 'rgba(20,20,40,0.85)'; c.fillRect(w * 0.15, h * 0.12, w * 0.7, h * 0.12);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h - 8, w, 8);
  });
}

// ---------- peças ----------
export const PECAS_MERCADO = {
  // Sala: piso de ladrilho grande, teto e paredes escuras. largura (x), profundidade (z), altura; centro em x=0, fundo em z=-profundidade.
  merc_sala(ctx, s) {
    const L = s.largura ?? 7, P = s.profundidade ?? 14, A = s.altura ?? 3.3, lad = s.ladrilho ?? 0.6, z0 = s.frente ?? 3;
    const g = new THREE.Group();
    const tp = texLadrilho(s.seed ?? 4); tp.repeat.set(L / (lad * 4), (P + z0) / (lad * 4));
    const piso = sombra(new THREE.Mesh(new THREE.PlaneGeometry(L, P + z0), std({ map: tp, roughness: s.aspereza ?? 0.55, metalness: 0.05, color: s.cor_piso ?? '#ffffff' })), false, true);
    piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, z0 - (P + z0) / 2); g.add(piso);
    const tt = texSujo(11, '#1a1b1f', 300); tt.repeat.set(L / 2, P / 2);
    const teto = sombra(new THREE.Mesh(new THREE.PlaneGeometry(L, P + z0), std({ map: tt, color: s.cor_teto ?? '#ffffff', roughness: 0.95 })), false, true);
    teto.rotation.x = Math.PI / 2; teto.position.set(0, A, z0 - (P + z0) / 2); g.add(teto);
    const tw = texSujo(12, '#22252c', 500); tw.repeat.set(3, 1);
    const parede = std({ map: tw, color: s.cor_parede ?? '#ffffff', roughness: 0.9 });
    caixa(g, parede, -L / 2 - 0.05, A / 2, z0 - (P + z0) / 2, 0.1, A, P + z0);
    caixa(g, parede, L / 2 + 0.05, A / 2, z0 - (P + z0) / 2, 0.1, A, P + z0);
    caixa(g, parede, 0, A / 2, -P - 0.05, L, A, 0.1);
    // vigas e calhas do teto (dão as formas que somem no escuro)
    const viga = std({ color: '#121317', roughness: 0.9 });
    for (let z = z0 - 1; z > -P; z -= 3.2) caixa(g, viga, 0, A - 0.12, z, L, 0.24, 0.3);
    return { obj: g, props: {} };
  },

  // Gôndola: comprimento ao longo de z, frente para +x. prateleiras com produtos; cabeceira com placa.
  merc_gondola(ctx, s) {
    const C = s.comprimento ?? 4.5, A = s.altura ?? 2.2, P = s.fundo ?? 0.55, n = s.prateleiras ?? 7, r = rng(s.seed ?? 21);
    const g = new THREE.Group();
    const metal = std({ color: s.cor ?? '#2c3446', roughness: 0.45, metalness: 0.55 });
    const metalClaro = std({ color: s.cor_borda ?? '#5b6680', roughness: 0.35, metalness: 0.6 });
    caixa(g, metal, -P / 2 + 0.03, A / 2, 0, 0.06, A, C);                      // fundo
    for (const z of [-C / 2, C / 2]) caixa(g, metal, 0, A / 2, z, P, A, 0.06);  // laterais
    // lateral da ponta com topo curvo (como na referência)
    const curva = new THREE.Shape(); curva.moveTo(-P / 2, 0); curva.lineTo(P / 2, 0); curva.lineTo(P / 2, A); curva.quadraticCurveTo(0, A + 0.22, -P / 2, A + 0.05); curva.lineTo(-P / 2, 0);
    const ponta = sombra(new THREE.Mesh(new THREE.ExtrudeGeometry(curva, { depth: 0.07, bevelEnabled: false }), metal));
    ponta.position.set(0, 0, C / 2 - 0.035); g.add(ponta);
    caixa(g, metal, 0, 0.09, 0, P, 0.18, C);                                       // rodapé
    const cores = s.cores ?? ['#c8202a', '#e8d030', '#d8d0c8', '#c04060', '#7a3aa0', '#3060c0', '#d06a2a', '#b89a60', '#a02030'];
    const mats = cores.map((cor, i) => std({ map: texRotulo(i * 7 + (s.seed ?? 21), cor), roughness: 0.6 }));
    const hP = (A - 0.25) / n;
    for (let i = 0; i < n; i++) {
      const y = 0.2 + i * hP;
      caixa(g, metal, 0.02, y, 0, P - 0.04, 0.03, C);
      caixa(g, metalClaro, P / 2 - 0.01, y + 0.015, 0, 0.03, 0.06, C);           // frente da prateleira (pega luz)
      // produtos: blocos de mesma embalagem enfileirados
      let z = -C / 2 + 0.05;
      while (z < C / 2 - 0.08) {
        const lote = 0.25 + r() * 0.6, mi = Math.floor(r() * mats.length);
        const bw = 0.07 + r() * 0.09, bh = Math.min(hP - 0.06, 0.12 + r() * 0.2), bd = 0.12 + r() * 0.2;
        if (r() < 0.12) { z += lote * 0.6; continue; }                          // falha na prateleira
        for (let zz = z; zz < Math.min(z + lote, C / 2 - 0.08); zz += bw + 0.008) {
          const tomb = r() < 0.04;
          const m = caixa(g, mats[mi], P / 2 - bd / 2 - 0.03 - r() * 0.03, y + 0.015 + bh / 2, zz + bw / 2, bd, bh, bw);
          if (tomb) { m.rotation.x = Math.PI / 2 * (r() > 0.5 ? 1 : -1); m.position.y = y + 0.015 + bw / 2; }
        }
        z += lote + 0.02;
      }
    }
    // placa de cabeceira (moldura amarela, painel azul, texto)
    if (s.placa !== false) {
      const pl = s.placa ?? {};
      const t = tex(512, 192, (c, w, h) => {
        c.fillStyle = pl.moldura ?? '#d8cc70'; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(0,0,0,0.15)'; for (let k = 0; k < 40; k++) c.fillRect(Math.random() * w, Math.random() * h, 20, 3);
        c.fillStyle = pl.fundo ?? '#4a3cc8'; c.fillRect(40, 36, w - 80, h - 72);
        c.fillStyle = pl.cor ?? '#e8e4ff'; c.font = `bold ${pl.fonte ?? 70}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(pl.texto ?? 'OFERTAS', w / 2, h / 2 + 4);
      });
      const [pw, ph] = pl.tam ?? [1.25, 0.47];
      const m = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.04, ph, pw), [std({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: pl.brilho ?? 0.12 }), std({ color: '#888' }), std({ color: '#666' }), std({ color: '#666' }), std({ color: '#666' }), std({ color: '#666' })]));
      m.position.set(P / 2 + 0.04, A + 0.05 + ph / 2, C / 2 - pw / 2 - (pl.recuo ?? 0.05));
      m.rotation.z = THREE.MathUtils.degToRad(pl.giro ?? -6);
      g.add(m);
    }
    return { obj: g, props: {} };
  },

  // Balcão do caixa: comprimento ao longo de z, frente (lado do cliente) para -x. Caixa registradora, latas vermelhas, faixa vermelha.
  merc_balcao(ctx, s) {
    const C = s.comprimento ?? 2.8, A = s.altura ?? 1.0, P = s.fundo ?? 0.8, r = rng(s.seed ?? 33);
    const g = new THREE.Group();
    const corpo = std({ map: texSujo(31, s.cor ?? '#3a3f6a', 60), roughness: 0.6, metalness: 0.2 });
    caixa(g, corpo, 0, A / 2, 0, P, A, C);
    caixa(g, std({ color: '#b8bcc8', roughness: 0.35, metalness: 0.4 }), 0, A + 0.02, 0, P + 0.06, 0.04, C + 0.06);   // tampo
    caixa(g, std({ color: s.faixa ?? '#b02030', roughness: 0.5 }), -P / 2 - 0.005, A - 0.12, 0, 0.01, 0.1, C);         // faixa vermelha
    // registradora + monitor
    const cinza = std({ color: '#8a8e96', roughness: 0.5, metalness: 0.3 });
    caixa(g, cinza, 0.05, A + 0.12, C / 2 - 0.45, 0.45, 0.2, 0.4);
    const mon = caixa(g, cinza, 0.15, A + 0.45, C / 2 - 0.45, 0.08, 0.32, 0.4); mon.rotation.z = 0.15;
    caixa(g, std({ color: '#1a2228', emissive: '#203040', emissiveIntensity: 0.4 }), 0.1, A + 0.45, C / 2 - 0.45, 0.01, 0.26, 0.34);
    // expositor de balas na frente (caixinhas coloridas inclinadas)
    for (let i = 0; i < 4; i++) {
      const cx = caixa(g, std({ color: ['#c8a040', '#a03040', '#d0c060', '#6040a0'][i], roughness: 0.6 }), -0.15, A + 0.1, C / 2 - 1.0 - i * 0.14, 0.2, 0.18, 0.12);
      cx.rotation.z = -0.3;
    }
    // pilha de latas vermelhas (pirâmide)
    const lata = new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12);
    const tl = tex(64, 32, (c, w, h) => { c.fillStyle = '#c01c1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0e0e0'; c.fillRect(0, 12, w, 5); c.fillStyle = '#601010'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3); });
    const ml = std({ map: tl, roughness: 0.35, metalness: 0.5 });
    const base = s.latas ?? [4, 6];
    for (let nivel = 0; nivel < (s.niveis ?? 5); nivel++) {
      const nx = base[0], nz = base[1] - (nivel > 3 ? 1 : 0);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
        const m = sombra(new THREE.Mesh(lata, ml));
        m.position.set(-0.12 + (i - nx / 2) * 0.075, A + 0.1 + nivel * 0.122, C / 2 - 1.9 + (k - nz / 2) * 0.075 + nivel * 0.0);
        m.rotation.y = r() * 6; g.add(m);
      }
    }
    // papéis e caixa de papelão em cima
    caixa(g, std({ color: '#9a7a50', roughness: 0.9 }), 0.15, A + 0.12, -C / 2 + 0.35, 0.4, 0.22, 0.45);
    return { obj: g, props: {} };
  },

  // Geladeiras de porta de vidro, frente para +z. n portas.
  merc_geladeira(ctx, s) {
    const n = s.portas ?? 3, L = s.porta ?? 0.75, A = s.altura ?? 2.1, P = 0.7, r = rng(s.seed ?? 41);
    const g = new THREE.Group();
    const corpo = std({ color: s.cor ?? '#2a2f38', roughness: 0.5, metalness: 0.4 });
    caixa(g, corpo, 0, A / 2, 0, n * L + 0.1, A, P);
    const garrafa = new THREE.CylinderGeometry(0.035, 0.04, 0.24, 8);
    const coresG = ['#6a4a2a', '#8a6a3a', '#3a2a1a', '#a07a40', '#504030'];
    for (let p = 0; p < n; p++) {
      const x0 = -n * L / 2 + p * L + L / 2;
      caixa(g, std({ color: '#0a0c10', emissive: s.luz_interna ?? '#1a2030', emissiveIntensity: 0.5 }), x0, A / 2, P / 2 - 0.02, L - 0.08, A - 0.2, 0.02);
      for (let sh = 0; sh < 5; sh++) {
        const y = 0.25 + sh * 0.37;
        caixa(g, corpo, x0, y - 0.02, P / 2 - 0.2, L - 0.1, 0.02, 0.3);
        for (let b = 0; b < 7; b++) {
          const m = new THREE.Mesh(garrafa, std({ color: coresG[Math.floor(r() * coresG.length)], roughness: 0.3, metalness: 0.1 }));
          m.position.set(x0 - L / 2 + 0.1 + b * 0.09, y + 0.12, P / 2 - 0.12); g.add(m);
        }
      }
      // moldura e vidro
      const mold = std({ color: '#3a404a', roughness: 0.4, metalness: 0.5 });
      caixa(g, mold, x0 - L / 2 + 0.02, A / 2, P / 2 + 0.02, 0.04, A - 0.1, 0.04);
      const vidro = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.06, A - 0.2), new THREE.MeshStandardMaterial({ color: '#8090a0', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.9 }));
      vidro.position.set(x0, A / 2, P / 2 + 0.03); g.add(vidro);
    }
    caixa(g, std({ color: '#1a1d24', emissive: '#30384a', emissiveIntensity: 0.3 }), 0, A + 0.12, 0.05, n * L + 0.1, 0.24, P - 0.1);
    return { obj: g, props: {} };
  },

  // Máquina/armário escuro no fundo (porta com painel), frente +z.
  merc_armario(ctx, s) {
    const [L, A, P] = s.tam ?? [0.8, 1.9, 0.6];
    const g = new THREE.Group();
    caixa(g, std({ map: texSujo(51, s.cor ?? '#2a3040', 300), roughness: 0.6, metalness: 0.3 }), 0, A / 2, 0, L, A, P);
    caixa(g, std({ color: '#151820', emissive: '#202838', emissiveIntensity: 0.1 }), 0, A * 0.75, P / 2 + 0.005, L * 0.7, A * 0.22, 0.01);
    return { obj: g, props: {} };
  },

  // Luminária quadrada de teto (painel que brilha). A luz em si vai em "luzes" da cena.
  merc_luminaria(ctx, s) {
    const [L, P] = s.tam ?? [0.7, 0.7];
    const g = new THREE.Group();
    caixa(g, std({ color: '#0c0d10', roughness: 1 }), 0, 0.055, 0, L + 0.02, 0.1, P + 0.02);
    const painel = new THREE.Mesh(new THREE.PlaneGeometry(L, P), new THREE.MeshBasicMaterial({ color: s.cor ?? '#e8f4ff', fog: false }));
    painel.rotation.x = Math.PI / 2; painel.position.y = 0; g.add(painel);
    // correntes até o teto
    const fio = std({ color: '#111', roughness: 0.6 });
    if (s.pendente) for (const [x, z] of [[-L / 2, -P / 2], [L / 2, P / 2]]) caixa(g, fio, x, (s.pendente ?? 0.4) / 2 + 0.1, z, 0.01, s.pendente ?? 0.4, 0.01);
    return { obj: g, props: {} };
  },

  // Fio solto: curva pendurada entre dois pontos (coordenadas da cena, a peça não deve ter pos).
  merc_fio(ctx, s) {
    const a = new THREE.Vector3(...(s.de ?? [0, 3.3, 0])), b = new THREE.Vector3(...(s.ate ?? [1, 3.3, -6]));
    const meio = a.clone().lerp(b, 0.5); meio.y -= s.queda ?? 0.6;
    const curva = new THREE.QuadraticBezierCurve3(a, meio, b);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 48, s.raio ?? 0.008, 6), std({ color: s.cor ?? '#3a2a10', roughness: 0.5, emissive: s.cor ?? '#3a2a10', emissiveIntensity: s.brilho ?? 0.3 }));
    const g = new THREE.Group(); g.add(m); return { obj: g, props: {} };
  },

  // Entulho: montes de sacos/trapos escuros e caixas caídas espalhados num raio.
  merc_entulho(ctx, s) {
    const r = rng(s.seed ?? 61), n = s.quantos ?? 14, R = s.raio ?? 0.8;
    const g = new THREE.Group();
    const cores = s.cores ?? ['#4a1c28', '#3a1830', '#5a2a30', '#2a1a24', '#603040'];
    for (let i = 0; i < n; i++) {
      const geo = new THREE.IcosahedronGeometry(0.08 + r() * 0.14, 1);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) * (0.7 + r() * 0.6), pos.getY(k) * (0.3 + r() * 0.3), pos.getZ(k) * (0.7 + r() * 0.6));
      geo.computeVertexNormals();
      const m = sombra(new THREE.Mesh(geo, std({ color: cores[Math.floor(r() * cores.length)], roughness: 0.85 })));
      m.position.set((r() - 0.5) * R * 1.2, 0.04, (r() - 0.5) * R * 2); m.rotation.y = r() * 6; g.add(m);
    }
    for (let i = 0; i < (s.caixas ?? 2); i++) {
      const m = caixa(g, std({ color: ['#b08a40', '#806030', '#9a7a3a'][i % 3], roughness: 0.85 }), (r() - 0.5) * R, 0.08, (r() - 0.5) * R * 2, 0.3, 0.16, 0.22);
      m.rotation.y = r() * 3; m.rotation.z = (r() - 0.5) * 0.6;
    }
    return { obj: g, props: {} };
  },
};
