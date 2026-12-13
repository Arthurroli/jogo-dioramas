// Monitor CRT genérico (bege, anos 90/2000) com TELA DESENHADA EM CANVAS: páginas de fórum, documento e lista,
// com TEXTO NOSSO (sem logo nem layout de site real). Criado para o BREU-016 (A2 crt-forum); reaproveitável (A6).
// spec: largura (m, da tela), paginas: [{tipo:'topico'|'documento'|'lista', ...}], imagens próprias via "img:<arq>".
// props (linha do tempo): ligada 0..1, pagina (índice, use degrau), posts (quantos posts visíveis; fração = entrando),
//   rolagem (px do canvas), destaque (índice do post com moldura; -1 nenhum), digitado 0..1 (documento),
//   estatica 0..1 (chiado por cima, troca de página), brilho (mult.). Tudo função pura de t → determinístico.
import * as THREE from 'three';
import { material } from './materiais.js';
import { imagem } from './recursos.js';
import { ruido, rng, clamp } from './util.js';

const CW = 1024, CH = 768;
function malha(geo, mat, x, y, z, pai, sombra = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m; }

// ---------- miniaturas (desenho próprio; nenhuma foto de terceiros) ----------
function persp(c, x, y, w, h, cores) { // corredor em ponto de fuga único
  const cx = x + w * 0.5, cy = y + h * 0.48, fw = w * 0.12, fh = h * 0.16;
  const q = (pts, cor) => { c.fillStyle = cor; c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.closePath(); c.fill(); };
  q([[x, y], [x + w, y], [cx + fw, cy - fh], [cx - fw, cy - fh]], cores.teto);
  q([[x, y + h], [x + w, y + h], [cx + fw, cy + fh], [cx - fw, cy + fh]], cores.piso);
  q([[x, y], [cx - fw, cy - fh], [cx - fw, cy + fh], [x, y + h]], cores.esq);
  q([[x + w, y], [cx + fw, cy - fh], [cx + fw, cy + fh], [x + w, y + h]], cores.dir);
  c.fillStyle = cores.fundo; c.fillRect(cx - fw, cy - fh, fw * 2, fh * 2);
  return { cx, cy, fw, fh };
}
const MINI = {
  corredor(c, x, y, w, h) {
    const p = persp(c, x, y, w, h, { teto: '#cfc6ae', piso: '#6e2a24', esq: '#b9a27c', dir: '#ad9672', fundo: '#2a2420' });
    for (let i = 0; i < 4; i++) { const u = 0.15 + i * 0.2, cyl = y + (p.cy - p.fh - y) * u; c.fillStyle = '#fff6d0'; c.fillRect(p.cx - w * 0.05 * (1 - u), cyl, w * 0.1 * (1 - u), 3); }
    c.fillStyle = '#4a3020'; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const u = 0.2 + i * 0.25, xx = s < 0 ? x + (p.cx - p.fw - x) * u : x + w - (x + w - p.cx - p.fw) * u; c.fillRect(xx - 6 * (1 - u), y + h * (0.25 + 0.2 * u), 12 * (1 - u) + 2, h * 0.45 * (1 - u * 0.75)); }
  },
  piscina(c, x, y, w, h) {
    c.fillStyle = '#d9dfe0'; c.fillRect(x, y, w, h);
    c.fillStyle = '#9fc4cc'; c.beginPath(); c.moveTo(x + w * 0.08, y + h * 0.42); c.lineTo(x + w * 0.92, y + h * 0.42); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(40,70,80,0.35)'; c.lineWidth = 1;
    for (let i = 0; i <= 14; i++) { c.beginPath(); c.moveTo(x + w * (0.08 + 0.84 * i / 14), y + h * 0.42); c.lineTo(x + w * i / 14, y + h); c.stroke(); }
    for (let j = 0; j < 7; j++) { const yy = y + h * (0.42 + 0.58 * (j / 7) ** 1.4); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); }
    c.fillStyle = '#eef3f2'; for (let i = 0; i < 5; i++) c.fillRect(x + w * (0.1 + i * 0.18), y + h * 0.06, w * 0.1, h * 0.2);
    c.fillStyle = '#3c5a60'; c.fillRect(x + w * 0.46, y + h * 0.44, w * 0.08, h * 0.05);
  },
  shopping(c, x, y, w, h) {
    const p = persp(c, x, y, w, h, { teto: '#8e938e', piso: '#bdb7aa', esq: '#5d605c', dir: '#575a56', fundo: '#1c1e1d' });
    c.strokeStyle = 'rgba(30,30,30,0.6)'; c.lineWidth = 1;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const u0 = i * 0.3, u1 = u0 + 0.24, X = (u) => (s < 0 ? x + (p.cx - p.fw - x) * u : x + w - (x + w - p.cx - p.fw) * u), Y0 = (u) => y + h * 0.3 + (p.cy - p.fh * 0.4 - y - h * 0.3) * u, Y1 = (u) => y + h * 0.9 - (y + h * 0.9 - p.cy - p.fh) * u;
      c.fillStyle = '#9a9c96'; c.beginPath(); c.moveTo(X(u0), Y0(u0)); c.lineTo(X(u1), Y0(u1)); c.lineTo(X(u1), Y1(u1)); c.lineTo(X(u0), Y1(u0)); c.closePath(); c.fill();
      for (let k = 1; k < 8; k++) { const f = k / 8; c.beginPath(); c.moveTo(X(u0), Y0(u0) + (Y1(u0) - Y0(u0)) * f); c.lineTo(X(u1), Y0(u1) + (Y1(u1) - Y0(u1)) * f); c.stroke(); } }
    c.fillStyle = '#e8eadf'; c.fillRect(p.cx - w * 0.2, y + h * 0.03, w * 0.4, h * 0.05);
  },
  estatua(c, x, y, w, h) {
    c.fillStyle = '#4b4a46'; c.fillRect(x, y, w, h);
    const g = c.createRadialGradient(x + w * 0.5, y + h * 0.5, 4, x + w * 0.5, y + h * 0.5, w * 0.5); g.addColorStop(0, '#6d6a62'); g.addColorStop(1, '#2c2b28'); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(20,20,18,0.85)'; c.fillRect(x + w * 0.44, y + h * 0.2, w * 0.12, h * 0.66); c.beginPath(); c.ellipse(x + w * 0.5, y + h * 0.18, w * 0.07, h * 0.08, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 160; i++) { const r = rng(900 + i); c.fillRect(x + r() * w, y + r() * h, 2, 2); }
  },
};

function desenharMini(c, nome, x, y, w, h) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (nome.startsWith('img:')) { const im = imagem(nome.slice(4)); const s = Math.max(w / im.width, h / im.height); c.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s); }
  else (MINI[nome] ?? MINI.estatua)(c, x, y, w, h);
  c.restore(); c.strokeStyle = '#8a95a8'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
}

function quebrar(c, txt, larg) { // quebra de linha simples por largura
  const out = []; for (const par of String(txt).split('\n')) { let l = ''; for (const p of par.split(' ')) { const t = l ? l + ' ' + p : p; if (c.measureText(t).width > larg && l) { out.push(l); l = p; } else l = t; } out.push(l); } return out;
}

// ---------- páginas ----------
const COR = { fundo: '#101826', barra: '#22324a', texto: '#d8dde6', fraco: '#8d9ab0', nome: '#9fd0ff', linha: '#2c3b55', destaque: '#ffd24a' };
const FONTE = (px, peso = 400) => `${peso} ${px}px "Courier New", monospace`;

function paginaTopico(c, pg, st) {
  const topo = 92; c.fillStyle = COR.fundo; c.fillRect(0, 0, CW, CH);
  c.save(); c.beginPath(); c.rect(0, topo, CW, CH - topo); c.clip(); c.translate(0, topo + 24 - st.rolagem);
  const vis = Math.min(pg.posts.length, Math.floor(st.posts + 1e-6)), entrando = st.posts - Math.floor(st.posts);
  let y = 0;
  pg.posts.forEach((p, i) => {
    if (i > vis || (i === vis && entrando <= 0.001)) return;
    const alfa = i === vis ? entrando : 1; c.globalAlpha = alfa;
    const x0 = i === 0 ? 34 : 70, larg = CW - x0 - 34;
    c.font = FONTE(30, 700); c.fillStyle = COR.nome; c.fillText(p.nome ?? 'Anônimo', x0 + 18, y + 40);
    c.font = FONTE(26); c.fillStyle = COR.fraco; c.fillText(`${p.data ?? ''}  Nº${p.num ?? ''}`, x0 + 18 + c.measureText((p.nome ?? 'Anônimo') + '   ').width * 1.15, y + 40);
    let yy = y + 64, h = 0; const temImg = !!p.img, iw = p.img_larg ?? 330, ih = Math.round(iw * 0.75);
    if (temImg) desenharMini(c, p.img, x0 + 18, yy, iw, ih);
    c.font = FONTE(p.fonte ?? 34); c.fillStyle = COR.texto;
    const tx = temImg ? x0 + 18 + iw + 26 : x0 + 18, linhas = quebrar(c, p.texto ?? '', larg - (tx - x0) - 18);
    let usados = 0, ult = null; const lim = p.digitavel ? Math.floor(st.digitado * (p.texto ?? '').length) : Infinity;
    linhas.forEach((l, k) => { const resto = lim - usados; if (resto <= 0) return; const s = l.slice(0, Math.max(0, resto)); usados += l.length + 1; c.fillText(s, tx, yy + 34 + k * 44); ult = [tx + c.measureText(s).width + 4, yy + 34 + k * 44]; });
    if (p.digitavel && lim < (p.texto ?? '').length && ult && Math.floor(st.t * 2.2) % 2 === 0) c.fillRect(ult[0], ult[1] - 26, 16, 30);
    h = Math.max(temImg ? ih : 0, linhas.length * 44 + 10) + 64 + 22;
    c.strokeStyle = COR.linha; c.lineWidth = 2; c.strokeRect(x0, y, larg, h - 10);
    if (st.destaque === i) { c.strokeStyle = COR.destaque; c.lineWidth = 6; c.strokeRect(x0 - 4, y - 4, larg + 8, h - 2); }
    p._y = y; p._h = h; y += h + 14; c.globalAlpha = 1;
  });
  c.restore();
  c.fillStyle = COR.barra; c.fillRect(0, 0, CW, topo);
  c.font = FONTE(34, 700); c.fillStyle = '#e9eef6'; c.fillText(pg.cabecalho ?? 'fórum anônimo  ›  paranormal', 30, 42);
  c.font = FONTE(26); c.fillStyle = COR.fraco; c.fillText(pg.subtitulo ?? '', 30, 78);
  if (pg.selo) { c.font = FONTE(26, 700); c.fillStyle = COR.destaque; c.fillText(pg.selo, CW - 30 - c.measureText(pg.selo).width, 78); }
}

function paginaDocumento(c, pg, st) {
  c.fillStyle = '#d9d4c4'; c.fillRect(0, 0, CW, CH);
  c.fillStyle = '#2b2a26'; c.font = FONTE(38, 700); c.fillText(pg.titulo ?? 'RELATÓRIO', 40, 64);
  c.fillRect(40, 84, CW - 80, 4);
  const iw = 300, ih = 360; if (pg.img) desenharMini(c, pg.img, CW - 40 - iw, 110, iw, ih);
  c.font = FONTE(30); const total = (pg.linhas ?? []).join('\n').length, lim = Math.floor(clamp(st.digitado) * total); let usados = 0;
  (pg.linhas ?? []).forEach((l, k) => {
    const resto = lim - usados; usados += l.length + 1; if (resto <= 0) return;
    const s = l.slice(0, resto); const y = 138 + k * 46; const tarja = l.startsWith('█');
    if (tarja) { c.fillStyle = '#111'; c.fillRect(40, y - 28, Math.min(l.length, resto) * 18, 34); } else { c.fillStyle = '#23221e'; c.fillText(s, 40, y); }
    if (resto < l.length && Math.floor(st.t * 2.2) % 2 === 0) { c.fillStyle = '#23221e'; c.fillRect(40 + c.measureText(s).width + 4, y - 26, 16, 30); }
  });
  if (pg.carimbo) { c.save(); c.translate(CW - 210, CH - 120); c.rotate(-0.18); c.strokeStyle = '#9b2a22'; c.lineWidth = 6; c.strokeRect(-150, -40, 300, 80); c.fillStyle = '#9b2a22'; c.font = FONTE(40, 700); c.textAlign = 'center'; c.fillText(pg.carimbo, 0, 14); c.restore(); }
}

function paginaLista(c, pg, st) {
  c.fillStyle = COR.fundo; c.fillRect(0, 0, CW, CH);
  c.save(); c.beginPath(); c.rect(0, 92, CW, CH - 92); c.clip();
  const alt = 54, i0 = Math.max(0, Math.floor(st.rolagem / alt) - 1), r0 = pg.rotulos ?? ['arquivo', 'registro', 'ficha'];
  for (let i = i0; i < i0 + 16; i++) {
    const y = 92 + 46 + i * alt - st.rolagem, n = (pg.inicio ?? 1) + i, r = rng(n * 7 + 3);
    c.font = FONTE(30); c.fillStyle = COR.nome; c.fillText(`${pg.prefixo ?? 'Ficha'} ${String(n).padStart(pg.digitos ?? 4, '0')}`, 40, y);
    c.fillStyle = COR.fraco; c.fillText(pg.semNumero ? `— ${r0[Math.floor(r() * r0.length)]}` : `— ${r0[Math.floor(r() * r0.length)]} nº ${Math.floor(r() * 9000 + 1000)}`, 290, y);
    c.fillStyle = '#5e6a80'; c.fillRect(780, y - 20, 120 + r() * 80, 18);
  }
  c.restore();
  c.fillStyle = COR.barra; c.fillRect(0, 0, CW, 92);
  c.font = FONTE(34, 700); c.fillStyle = '#e9eef6'; c.fillText(pg.cabecalho ?? 'índice', 30, 42);
  c.font = FONTE(26); c.fillStyle = COR.fraco; c.fillText(pg.subtitulo ?? '', 30, 78);
}
const PAGINAS = { topico: paginaTopico, documento: paginaDocumento, lista: paginaLista };

export function crt(ctx, s) {
  const g = new THREE.Group(), w = s.largura ?? 0.34, h = w * 0.75, caixa = material({ cor: s.cor ?? '#7f7967', rough: 0.7 });
  // gabinete: frente larga + traseira afunilada (tubo)
  malha(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06), caixa, 0, 0, 0, g);
  malha(new THREE.BoxGeometry(w * 0.92, h * 0.9, w * 0.7), caixa, 0, -0.005, -w * 0.38, g);
  malha(new THREE.BoxGeometry(w * 0.6, h * 0.6, w * 0.3), caixa, 0, -0.01, -w * 0.85, g);
  malha(new THREE.BoxGeometry(w * 0.55, 0.03, w * 0.55), caixa, 0, -h / 2 - 0.055, -w * 0.3, g);
  malha(new THREE.BoxGeometry(0.03, 0.012, 0.004), material({ cor: '#5bd35b', emissivo: '#5bd35b', intensidadeEmissiva: 1 }), w / 2 - 0.02, -h / 2 - 0.022, 0.031, g, false);
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d');
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearFilter;
  const geo = new THREE.PlaneGeometry(w, h, 16, 12), pa = geo.attributes.position;           // vidro abaulado
  for (let i = 0; i < pa.count; i++) { const u = pa.getX(i) / (w / 2), v = pa.getY(i) / (h / 2); pa.setZ(i, 0.012 * (1 - 0.5 * (u * u + v * v))); }
  geo.computeVertexNormals();
  const tm = new THREE.MeshBasicMaterial({ map: tx, color: '#000000', fog: false });
  const tela = malha(geo, tm, 0, 0, 0.031, g, false);
  const L = new THREE.PointLight(s.cor_luz ?? '#a9c2ea', 0, s.distancia ?? 4, 2); L.position.set(0, 0.05, 0.55); g.add(L);
  const I = (s.intensidade ?? 1.4) * ctx.multLuz, paginas = s.paginas ?? [{ tipo: 'topico', posts: [] }];
  const ruidoCv = document.createElement('canvas'); ruidoCv.width = 160; ruidoCv.height = 120; const rc = ruidoCv.getContext('2d'), rimg = rc.createImageData(160, 120);
  const st = { ligada: s.ligada ?? 1, pagina: s.pagina ?? 0, posts: s.posts ?? 0, rolagem: s.rolagem ?? 0, destaque: s.destaque ?? -1, digitado: s.digitado ?? 1, estatica: 0, brilho: 1, t: 0 };
  let chave = '';
  const desenhar = (t) => {
    const k = [st.pagina | 0, st.posts.toFixed(3), st.rolagem.toFixed(1), st.destaque | 0, st.digitado.toFixed(3), st.estatica > 0.01 ? Math.floor(t * 24) : 0, Math.floor(t * 2.2) % 2].join('|');
    if (k === chave) return; chave = k;
    const pg = paginas[clamp(Math.round(st.pagina), 0, paginas.length - 1)];
    st.t = t; (PAGINAS[pg.tipo] ?? paginaTopico)(c, pg, st);
    c.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = 0; y < CH; y += 4) c.fillRect(0, y, CW, 2);                 // linhas de varredura
    const vg = c.createRadialGradient(CW / 2, CH / 2, CH * 0.35, CW / 2, CH / 2, CW * 0.65); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, CW, CH);
    if (st.estatica > 0.01) { const r = rng(Math.floor(t * 24) + 11), d = rimg.data; for (let i = 0; i < d.length; i += 4) { const v = r() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } rc.putImageData(rimg, 0, 0); c.globalAlpha = clamp(st.estatica); c.imageSmoothingEnabled = false; c.drawImage(ruidoCv, 0, 0, CW, CH); c.globalAlpha = 1; }
    tx.needsUpdate = true;
  };
  const num = (k) => (v) => (st[k] = v);
  return {
    obj: g, luz: L, alvos: { tela },
    props: { ligada: num('ligada'), pagina: num('pagina'), posts: num('posts'), rolagem: num('rolagem'), destaque: num('destaque'), digitado: num('digitado'), estatica: num('estatica'), brilho: num('brilho') },
    tick: (t) => {
      desenhar(t);
      const f = (0.97 + 0.03 * ruido(t * 50, 8)) * st.brilho * clamp(st.ligada);
      tm.color.setScalar(f * (s.brilho_tela ?? 1)); L.intensity = I * f;
    },
  };
}
