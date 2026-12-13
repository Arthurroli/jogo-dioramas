// Peças do BREU-016 A5–A9 (Claude, 25/11/2026). Registradas em OBJETOS no fim de objetos.js (só acréscimo).
// crt_texto (contador, chuvisco com data, página arquivada genérica, texto) · foto_mesa · pichacao · carrinho_rc.
// Tudo desenho próprio em canvas, sem logo nem layout de site real, sem a foto original. Determinístico (função de t).
import * as THREE from 'three';
import { material, estiloMateriais } from './materiais.js';
import { ruido, rng, spline } from './util.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function malha(geo, mat, x, y, z, pai, sombra = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m; }
function matMapa(tx, extra = {}) {
  const p = { map: tx, ...extra };
  return estiloMateriais().modo === 'lambert' ? new THREE.MeshLambertMaterial(p) : new THREE.MeshStandardMaterial({ roughness: 0.55, ...p });
}
const fmtMil = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** "Sala amarela" genérica em perspectiva (miniatura). Reconstrução nossa. */
function desenharSalaAmarela(c, x, y, w, h, seed = 1, vao = 0.5) {
  const r = rng(seed); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  const fx = x + w * (0.3 + 0.4 * vao), fy = y + h * 0.46, bw = w * 0.34, bh = h * 0.4, bx0 = fx - bw / 2, by0 = fy - bh / 2;
  const q = (pts, cor) => { c.fillStyle = cor; c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.closePath(); c.fill(); };
  q([[x, y], [bx0, by0], [bx0, by0 + bh], [x, y + h]], '#cdb85a');
  q([[x + w, y], [bx0 + bw, by0], [bx0 + bw, by0 + bh], [x + w, y + h]], '#e3d47a');
  q([[x, y], [x + w, y], [bx0 + bw, by0], [bx0, by0]], '#efe6b4');
  q([[x, y + h], [x + w, y + h], [bx0 + bw, by0 + bh], [bx0, by0 + bh]], '#a8955a');
  c.fillStyle = '#e8d97e'; c.fillRect(bx0, by0, bw, bh);
  c.fillStyle = '#6d5f2c'; c.fillRect(bx0 + bw * 0.38, by0 + bh * 0.25, bw * 0.24, bh * 0.75);
  c.fillStyle = '#fffbe6';
  for (const k of [0.2, 0.55, 0.8]) { const yy = y + (by0 - y) * k, ww = w * 0.16 * (1 - k * 0.7); c.fillRect(fx - ww / 2 + (x + w / 2 - fx) * (1 - k), yy, ww, Math.max(2, h * 0.03 * (1 - k * 0.6))); }
  for (let k = 0; k < 5; k++) { c.fillStyle = `rgba(70,55,20,${0.15 + r() * 0.15})`; c.beginPath(); c.ellipse(x + w * (0.2 + r() * 0.6), y + h * (0.8 + r() * 0.15), w * (0.04 + r() * 0.07), h * 0.02, 0, 0, 7); c.fill(); }
  c.restore();
}

export const PECAS_BREU016B = {
  /** Monitor CRT bege com tela de canvas. s.telas = lista:
   *  {tipo:'texto', titulo, linhas[]} · {tipo:'pagina', titulo, sub, fotos:n, destaque:i, rolagem:px}
   *  · {tipo:'contador', rotulo, de, ate} · {tipo:'chuvisco', texto}.
   *  props: tela (índice; use degrau), valor (0..1: linhas reveladas / rolagem / contagem), ligada. */
  crt_texto(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.42, h = w * 0.84, d = w * 0.9;
    const corpo = material({ cor: s.cor ?? '#c9c0a4', rough: 0.6 });
    malha(box(w, h, d * 0.55), corpo, 0, h / 2, d * 0.2, g);
    malha(box(w * 0.7, h * 0.72, d * 0.5), corpo, 0, h * 0.44, -d * 0.3, g);
    const CW = 320, CH = 240, cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d');
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearFilter;
    const tela = malha(new THREE.PlaneGeometry(w * 0.8, w * 0.6), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0 }), 0, h * 0.53, d * 0.475 + 0.002, g, false);
    const L = new THREE.PointLight(s.cor_luz ?? '#c4d4cc', 0, s.distancia ?? 4, 2); L.position.set(0, h * 0.53, d * 0.9); g.add(L);
    const telas = s.telas ?? [{ tipo: 'texto', linhas: [''] }];
    let it = s.tela ?? 0, val = s.valor ?? 1, lig = s.ligada ?? 1; const I = (s.intensidade ?? 1.2) * ctx.multLuz;
    const img = c.createImageData(CW, CH);
    const v01 = () => Math.max(0, Math.min(1, val));
    const desenhar = (t) => {
      const T = telas[Math.max(0, Math.min(telas.length - 1, Math.round(it)))];
      if (T.tipo === 'chuvisco') {
        const r = rng(Math.floor(t * 24) + 3), dd = img.data;
        for (let i = 0; i < dd.length; i += 4) { const v = r() * 200 * (0.7 + 0.3 * Math.sin(i / CW / 3 + t * 40)); dd[i] = dd[i + 1] = dd[i + 2] = v; dd[i + 3] = 255; }
        c.putImageData(img, 0, 0);
        if (T.texto) { c.font = 'bold 40px "Courier New", monospace'; c.fillStyle = '#000'; c.fillText(T.texto, 24, 58); c.fillStyle = '#f4f4f0'; c.fillText(T.texto, 21, 55); }
      } else if (T.tipo === 'contador') {
        c.fillStyle = '#0d0f12'; c.fillRect(0, 0, CW, CH);
        c.fillStyle = '#9aaab2'; c.font = 'bold 26px Arial'; c.fillText(T.rotulo ?? 'visualizações', 18, 56);
        const n = (T.de ?? 0) + ((T.ate ?? 1) - (T.de ?? 0)) * v01();
        c.fillStyle = '#f4f4ec'; c.font = 'bold 56px Arial'; c.fillText(fmtMil(n), 18, 134);
        c.fillStyle = '#2a2f36'; c.fillRect(18, 168, CW - 36, 18); c.fillStyle = '#d8c25a'; c.fillRect(18, 168, (CW - 36) * v01(), 18);
      } else if (T.tipo === 'pagina') {
        c.fillStyle = '#dcdad2'; c.fillRect(0, 0, CW, CH);
        const off = -v01() * (T.rolagem ?? 0);
        c.fillStyle = '#4b5a6e'; c.fillRect(0, off, CW, 42); c.fillStyle = '#f4f2ea'; c.font = 'bold 22px "Times New Roman", serif'; c.fillText(T.titulo ?? '', 12, off + 29);
        c.fillStyle = '#2b2b2b'; c.font = 'bold 17px "Times New Roman", serif'; c.fillText(T.sub ?? '', 12, off + 64);
        const n = T.fotos ?? 6, cols = 3, tw = 88, th = 62;
        for (let i = 0; i < n; i++) {
          const px = 14 + (i % cols) * (tw + 14), py = off + 80 + Math.floor(i / cols) * (th + 28);
          c.fillStyle = '#fff'; c.fillRect(px - 3, py - 3, tw + 6, th + 6);
          desenharSalaAmarela(c, px, py, tw, th, 40 + i, (i * 0.37) % 1);
          if (i === T.destaque && T.piscar !== false && Math.floor(t * 2.4) % 2 === 0) { c.strokeStyle = '#c0392b'; c.lineWidth = 4; c.strokeRect(px - 7, py - 7, tw + 14, th + 14); }
          c.fillStyle = '#666'; c.fillRect(px, py + th + 8, tw * 0.8, 5);
        }
      } else {
        c.fillStyle = '#0b0e0a'; c.fillRect(0, 0, CW, CH);
        if (T.titulo) { c.fillStyle = '#2f4a32'; c.fillRect(0, 0, CW, 36); c.fillStyle = '#e6f0dc'; c.font = 'bold 22px "Courier New", monospace'; c.fillText(T.titulo, 10, 25); }
        const ls = T.linhas ?? [], nv = Math.ceil(ls.length * v01());
        c.font = 'bold 22px "Courier New", monospace'; c.fillStyle = '#cfe3bf';
        for (let i = 0; i < nv; i++) c.fillText(ls[i], 10, 68 + i * 30);
        if (Math.floor(t * 2) % 2 === 0) c.fillRect(12 + (nv > 0 ? ls[nv - 1].length * 13.2 : 0), 52 + Math.max(0, nv - 1) * 30, 12, 21);
      }
      for (let y = 0; y < CH; y += 3) { c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, y, CW, 1); }
      tx.needsUpdate = true;
    };
    return { obj: g, luz: L, alvos: { tela }, props: { tela: (v) => (it = v), valor: (v) => (val = v), ligada: (v) => (lig = v) },
      tick: (t) => { desenhar(t); const f = 0.92 + 0.08 * ruido(t * 14, 9); tela.material.emissiveIntensity = (s.brilho ?? 1.1) * lig; L.intensity = I * lig * f; } };
  },

  /** Foto impressa: motivo 'sala' | 'corredor' | 'carpete' | 'tomada' | 'forro'. Deitada (padrão) ou s.em_pe. */
  foto_mesa(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 0.15, h = s.altura ?? 0.1, N = 256, M = Math.round(N * h / w);
    const cv = document.createElement('canvas'); cv.width = N; cv.height = M; const c = cv.getContext('2d'), r = rng(s.seed ?? 5), b = 10;
    c.fillStyle = '#efece2'; c.fillRect(0, 0, N, M);
    const x = b, y = b, iw = N - 2 * b, ih = M - 2 * b, mot = s.motivo ?? 'sala';
    if (mot === 'sala' || mot === 'corredor') desenharSalaAmarela(c, x, y, iw, ih, s.seed ?? 5, mot === 'corredor' ? 0.5 : 0.66);
    else if (mot === 'carpete') {
      c.fillStyle = '#9c8a52'; c.fillRect(x, y, iw, ih);
      for (let k = 0; k < 2600; k++) { c.fillStyle = `rgba(${60 + r() * 90 | 0},${50 + r() * 70 | 0},${20 + r() * 30 | 0},0.35)`; c.fillRect(x + r() * iw, y + r() * ih, 2, 2); }
      c.fillStyle = 'rgba(60,45,15,0.45)'; c.beginPath(); c.ellipse(x + iw * 0.55, y + ih * 0.55, iw * 0.25, ih * 0.2, 0.4, 0, 7); c.fill();
    } else if (mot === 'tomada') {
      c.fillStyle = '#dccb70'; c.fillRect(x, y, iw, ih); c.fillStyle = '#f3efe2'; c.fillRect(x + iw * 0.4, y + ih * 0.2, iw * 0.2, ih * 0.6);
      c.fillStyle = '#3a352a'; for (const yy of [0.33, 0.6]) { c.fillRect(x + iw * 0.46, y + ih * yy, iw * 0.025, ih * 0.09); c.fillRect(x + iw * 0.52, y + ih * yy, iw * 0.025, ih * 0.09); }
    } else {
      c.fillStyle = '#ece4bc'; c.fillRect(x, y, iw, ih); c.strokeStyle = '#a99d6c'; c.lineWidth = 3;
      for (let k = 0; k <= 6; k++) { c.beginPath(); c.moveTo(x + iw * k / 6, y); c.lineTo(x + iw * k / 6, y + ih); c.stroke(); }
      for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(x, y + ih * k / 4); c.lineTo(x + iw, y + ih * k / 4); c.stroke(); }
      c.fillStyle = '#fffdf0'; c.fillRect(x + iw * 0.36, y + ih * 0.3, iw * 0.3, ih * 0.22);
    }
    const gr = c.createRadialGradient(N * 0.52, M * 0.45, 0, N * 0.52, M * 0.45, N * 0.4); gr.addColorStop(0, 'rgba(255,255,240,0.12)'); gr.addColorStop(1, 'rgba(255,255,240,0)'); c.fillStyle = gr; c.fillRect(x, y, iw, ih);
    for (let k = 0; k < 1500; k++) { c.fillStyle = `rgba(0,0,0,${r() * 0.12})`; c.fillRect(x + r() * iw, y + r() * ih, 1.5, 1.5); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = malha(new THREE.PlaneGeometry(w, h), matMapa(tx), 0, s.em_pe ? h / 2 : 0.002, 0, g, false);
    if (!s.em_pe) m.rotation.x = -Math.PI / 2;
    return { obj: g, alvos: { foto: m }, props: {} };
  },

  /** Pichação abstrata (rabiscos de spray, sem letras nem marca), plano transparente voltado para +z. */
  pichacao(ctx, s) {
    const g = new THREE.Group(), w = s.largura ?? 1.6, h = s.altura ?? 0.9, N = 512, M = Math.round(N * h / w);
    const cv = document.createElement('canvas'); cv.width = N; cv.height = M; const c = cv.getContext('2d'), r = rng(s.seed ?? 9);
    const cores = s.cores ?? ['#1d1d22', '#b0262a', '#2a5fa8'];
    for (let k = 0; k < (s.tracos ?? 9); k++) {
      c.strokeStyle = cores[k % cores.length]; c.lineWidth = 8 + r() * 14; c.lineCap = 'round'; c.globalAlpha = 0.88;
      c.beginPath(); let px = r() * N, py = M * (0.2 + r() * 0.6); c.moveTo(px, py);
      for (let j = 0; j < 5; j++) { const nx = Math.max(10, Math.min(N - 10, px + (r() - 0.45) * N * 0.35)), ny = M * (0.12 + r() * 0.7); c.bezierCurveTo(px + (r() - 0.5) * 120, py - 80 * r(), nx + (r() - 0.5) * 120, ny + 80 * r(), nx, ny); px = nx; py = ny; }
      c.stroke();
      for (let j = 0; j < 3; j++) { c.lineWidth = 3; c.beginPath(); const dx = px + (r() - 0.5) * 30; c.moveTo(dx, py); c.lineTo(dx, Math.min(M, py + 20 + r() * 60)); c.stroke(); }
    }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    malha(new THREE.PlaneGeometry(w, h), matMapa(tx, { transparent: true, depthWrite: false }), 0, h / 2, 0.002, g, false);
    return { obj: g, props: {} };
  },

  /** Carrinho de controle remoto genérico (sem marca). s.pontos [[x,z]…], s.fechado (circuito), s.cor, s.escala_rc.
   *  prop caminho: posição no traçado (fechado: 1 = uma volta, aceita >1). */
  carrinho_rc(ctx, s) {
    const g = new THREE.Group(), k = s.escala_rc ?? 1;
    const lata = material({ cor: s.cor ?? '#c23b22', rough: 0.4 }), preto = material({ cor: '#141414', rough: 0.9 });
    malha(box(0.2 * k, 0.05 * k, 0.4 * k), lata, 0, 0.07 * k, 0, g);
    malha(box(0.15 * k, 0.06 * k, 0.16 * k), material({ cor: '#20262c', rough: 0.3 }), 0, 0.12 * k, -0.02 * k, g);
    malha(box(0.24 * k, 0.012 * k, 0.07 * k), lata, 0, 0.16 * k, -0.17 * k, g);
    for (const [x, z] of [[-0.12, 0.13], [0.12, 0.13], [-0.12, -0.13], [0.12, -0.13]]) { const rr = malha(new THREE.CylinderGeometry(0.05 * k, 0.05 * k, 0.05 * k, 12), preto, x * k, 0.05 * k, z * k, g); rr.rotation.z = Math.PI / 2; }
    malha(new THREE.CylinderGeometry(0.003, 0.003, 0.22 * k, 4), preto, 0.07 * k, 0.24 * k, -0.12 * k, g, false);
    let pts = (s.pontos ?? [[0, 0], [0, 1]]).map(([x, z]) => [x, 0, z]);
    const nOrig = pts.length; if (s.fechado) pts = [pts[nOrig - 1], ...pts, pts[0], pts[1]];
    const em = (u) => { if (!s.fechado) return spline(pts, u); const f = u - Math.floor(u), n = pts.length - 1; return spline(pts, (1 + f * nOrig) / n); };
    const pos = (u) => { const a = em(u), b = em(u + 0.004); g.position.set(a[0], s.chao ?? 0, a[2]); g.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); };
    pos(s.caminho ?? 0);
    return { obj: g, props: { caminho: (v) => pos(v) } };
  },
};
